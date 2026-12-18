import { NextResponse } from "next/server";
import { db } from "@/db";
import { serviceRequests, tables, hotels, tableAssignments } from "@/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession, isOperationalKioskRole } from "@/lib/kitchen-auth";
import { getAssignmentContext, getWaiterServiceRequests } from "@/lib/waiter-data";

export async function POST(req: Request) {
  try {
    const { hotelId, tableId, type } = await req.json();

    if (!hotelId || !tableId || !type) {
      return NextResponse.json({ error: "hotelId, tableId, and type are required" }, { status: 400 });
    }

    if (!["call_waiter", "request_bill", "need_help"].includes(type)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    const [table] = await db
      .select({ id: tables.id })
      .from(tables)
      .where(and(eq(tables.id, tableId), eq(tables.hotelId, hotelId)))
      .limit(1);

    if (!table) {
      return NextResponse.json({ error: "Invalid table" }, { status: 400 });
    }

    // Look up assigned waiter for this table
    const [assignment] = await db
      .select({ userId: tableAssignments.userId })
      .from(tableAssignments)
      .where(and(eq(tableAssignments.hotelId, hotelId), eq(tableAssignments.tableId, tableId)))
      .limit(1);

    const [request] = await db.insert(serviceRequests).values({
      hotelId,
      tableId,
      type,
      status: "pending",
    }).returning();

    return NextResponse.json({ ...request, assignedWaiterId: assignment?.userId || null });
  } catch (err: any) {
    console.error("Service request error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");

    let hotelId: string | undefined;
    let userRole: string | undefined;
    let userId: string | undefined;

    if (scope === "waiter") {
      const kitchenSession = await getKitchenSession(req);
      if (kitchenSession?.hotelId && isOperationalKioskRole(kitchenSession.role)) {
        hotelId = kitchenSession.hotelId;
        userRole = kitchenSession.role;
        userId = kitchenSession.userId;
      }
    }

    if (!hotelId) {
      const roleInfo = await getUserRole();
      const rawKitchen = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
      const kitchenSession = rawKitchen && isOperationalKioskRole(rawKitchen.role) ? rawKitchen : null;
      hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;
      userRole = roleInfo?.role || kitchenSession?.role;
      userId = roleInfo?.userId || kitchenSession?.userId;
    }

    if (!hotelId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check hotel settings
    const [hotel] = await db
      .select({ settings: hotels.settings })
      .from(hotels)
      .where(eq(hotels.id, hotelId))
      .limit(1);

    if (scope === "waiter") {
      const { assignmentEnabled, assignedTableIds } = await getAssignmentContext(
        hotelId,
        hotel?.settings,
        userRole || "waiter",
        userId
      );
      const scopedTableIds =
        assignmentEnabled && userRole === "waiter" ? assignedTableIds : null;
      const waiterRequests = await getWaiterServiceRequests({
        hotelId,
        tableIds: scopedTableIds,
      });
      return NextResponse.json(waiterRequests);
    }

    const isWaiter = userRole === "waiter";
    const settings = (hotel?.settings as any) || {};
    const assignmentEnabled = settings.enableTableAssignment === true;

    let assignedTableIds: string[] | null = null;

    // If waiter and assignment enabled, get their assigned tables
    if (isWaiter && assignmentEnabled && userId) {
      const assignments = await db
        .select({ tableId: tableAssignments.tableId })
        .from(tableAssignments)
        .where(and(eq(tableAssignments.hotelId, hotelId), eq(tableAssignments.userId, userId)));

      assignedTableIds = assignments.map((a) => a.tableId);

      if (assignedTableIds.length === 0) {
        return NextResponse.json([]);
      }
    }

    const baseQuery = db
      .select({
        id: serviceRequests.id,
        type: serviceRequests.type,
        status: serviceRequests.status,
        tableId: serviceRequests.tableId,
        tableNumber: tables.tableNumber,
        createdAt: serviceRequests.createdAt,
      })
      .from(serviceRequests)
      .leftJoin(tables, eq(serviceRequests.tableId, tables.id))
      .where(
        assignedTableIds
          ? and(
              eq(serviceRequests.hotelId, hotelId),
              eq(serviceRequests.status, "pending"),
              inArray(serviceRequests.tableId, assignedTableIds)
            )
          : and(
              eq(serviceRequests.hotelId, hotelId),
              eq(serviceRequests.status, "pending")
            )
      )
      .orderBy(desc(serviceRequests.createdAt))
      .limit(20);

    const requests = await baseQuery;

    return NextResponse.json(requests);
  } catch (error) {
    console.error("Service requests GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
