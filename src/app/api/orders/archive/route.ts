import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { eq, and, sql, desc, lt, inArray } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function POST() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cutoff = new Date();
  cutoff.setHours(cutoff.getHours() - 24);

  const archived = await db
    .update(orders)
    .set({ isArchived: true })
    .where(
      and(
        eq(orders.hotelId, roleInfo.hotelId),
        eq(orders.isArchived, false),
        inArray(orders.status, ["completed", "cancelled"]),
        lt(orders.createdAt, cutoff)
      )
    )
    .returning({ id: orders.id });

  return NextResponse.json({ archived: archived.length });
}

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawLimit = Number(searchParams.get("limit") ?? 50);
  const rawOffset = Number(searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 50;
  const offset = Number.isFinite(rawOffset) ? Math.max(Math.trunc(rawOffset), 0) : 0;

  const history = await db
    .select({
      id: orders.id,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      orderType: orders.orderType,
      totalAmount: orders.totalAmount,
      vatAmount: orders.vatAmount,
      serviceCharge: orders.serviceCharge,
      tipAmount: orders.tipAmount,
      discountAmount: orders.discountAmount,
      createdAt: orders.createdAt,
      tableId: orders.tableId,
    })
    .from(orders)
    .where(eq(orders.hotelId, roleInfo.hotelId))
    .orderBy(desc(orders.createdAt))
    .limit(limit)
    .offset(offset);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(orders)
    .where(eq(orders.hotelId, roleInfo.hotelId));

  return NextResponse.json({
    orders: history,
    total: countRow?.count || 0,
  });
}
