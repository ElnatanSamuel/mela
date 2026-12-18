import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession, isOperationalKioskRole } from "@/lib/kitchen-auth";
import { getAssignmentContext, getWaiterOrders } from "@/lib/waiter-data";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const queryHotelId = searchParams.get("hotelId");
  const activeOnly = searchParams.get("active") === "true";

  const scope = searchParams.get("scope");

  // Try kitchen-session first when scope=waiter to avoid Supabase auth round-trip
  let hotelId: string | null = null;
  let userRole: string | null = null;
  let userId: string | null = null;

  if (scope === "waiter") {
    const kitchenSession = await getKitchenSession(req);
    if (kitchenSession && isOperationalKioskRole(kitchenSession.role)) {
      hotelId = kitchenSession.hotelId;
      userRole = kitchenSession.role || "kitchen";
      userId = kitchenSession.userId || null;
    }
  }

  if (!hotelId) {
    const roleInfo = await getUserRole();
    if (roleInfo?.hotelId) {
      hotelId = roleInfo.role === "platform_admin" && queryHotelId ? queryHotelId : roleInfo.hotelId;
      userRole = roleInfo.role;
      userId = roleInfo.userId;
    } else {
      const kitchenSession = await getKitchenSession(req);
      if (kitchenSession && isOperationalKioskRole(kitchenSession.role)) {
        hotelId = kitchenSession.hotelId;
        userRole = kitchenSession.role || "kitchen";
        userId = kitchenSession.userId || null;
      }
    }
  }

  if (!hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [hotel] = await db
    .select({ settings: hotels.settings })
    .from(hotels)
    .where(eq(hotels.id, hotelId))
    .limit(1);

  const { assignmentEnabled, assignedTableIds } = await getAssignmentContext(
    hotelId,
    hotel?.settings,
    userRole || "waiter",
    userId || undefined
  );
  const scopedTableIds =
    assignmentEnabled && userRole === "waiter" ? assignedTableIds : null;

  const ordersWithItems = await getWaiterOrders({
    hotelId,
    tableIds: scopedTableIds,
    todayOnly: scope === "waiter",
    activeOnly: scope === "waiter" ? searchParams.get("active") !== "false" : activeOnly,
    includeTransactionId: scope !== "waiter",
  });

  return NextResponse.json(ordersWithItems);
}
