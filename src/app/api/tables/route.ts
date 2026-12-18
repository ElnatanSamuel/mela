import { NextResponse } from "next/server";
import { db } from "@/db";
import { tables, hotels, orders } from "@/db/schema";
import { eq, and, notInArray, desc } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  const kitchenSession = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
  const hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;
  if (!hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [hotelTables, activeOrders] = await Promise.all([
    db
      .select({
        id: tables.id,
        tableNumber: tables.tableNumber,
        capacity: tables.capacity,
        status: tables.status,
        sectionId: tables.sectionId,
        statusChangedAt: tables.statusChangedAt,
        hotelSlug: hotels.slug,
      })
      .from(tables)
      .innerJoin(hotels, eq(tables.hotelId, hotels.id))
      .where(eq(tables.hotelId, hotelId)),
    db
      .select({
        id: orders.id,
        tableId: orders.tableId,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        totalAmount: orders.totalAmount,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(
        and(
          eq(orders.hotelId, hotelId),
          eq(orders.isArchived, false),
          notInArray(orders.status, ["completed", "cancelled"]),
        ),
      )
      .orderBy(desc(orders.createdAt)),
  ]);

  const ordersByTable = new Map<
    string,
    {
      id: string;
      status: string;
      paymentStatus: string;
      totalAmount: number;
      createdAt: string;
    }[]
  >();

  for (const o of activeOrders) {
    const list = ordersByTable.get(o.tableId) ?? [];
    list.push({
      id: o.id,
      status: o.status,
      paymentStatus: o.paymentStatus,
      totalAmount: Number(o.totalAmount),
      createdAt: o.createdAt.toISOString(),
    });
    ordersByTable.set(o.tableId, list);
  }

  const enriched = hotelTables.map((t) => {
    const tableOrders = ordersByTable.get(t.id) ?? [];
    const activeOrderTotal = tableOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const oldestOrderAt =
      tableOrders.length > 0 ? tableOrders[tableOrders.length - 1].createdAt : null;

    return {
      ...t,
      activeOrderCount: tableOrders.length,
      activeOrderTotal,
      oldestOrderAt,
      activeOrders: tableOrders,
    };
  });

  return NextResponse.json(enriched);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { tableNumber, capacity, sectionId } = await req.json();
  if (typeof tableNumber !== "string" || !tableNumber.trim()) {
    return NextResponse.json({ error: "tableNumber is required" }, { status: 400 });
  }

  const parsedCapacity = capacity !== undefined ? Number(capacity) : 4;
  if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
    return NextResponse.json({ error: "capacity must be a positive integer" }, { status: 400 });
  }

  const [newTable] = await db.insert(tables).values({
    hotelId: roleInfo.hotelId,
    tableNumber: tableNumber.trim(),
    capacity: parsedCapacity,
    sectionId: typeof sectionId === "string" && sectionId ? sectionId : null,
  }).returning();

  return NextResponse.json(newTable);
}
