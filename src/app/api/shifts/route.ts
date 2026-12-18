import { NextResponse } from "next/server";
import { db } from "@/db";
import { shifts, orders } from "@/db/schema";
import { eq, and, isNull, sql } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { autoCloseExpiredShifts } from "@/lib/shift-auto-close";

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await autoCloseExpiredShifts(roleInfo.hotelId);

  const activeShift = await db
    .select()
    .from(shifts)
    .where(and(eq(shifts.hotelId, roleInfo.hotelId), isNull(shifts.closedAt)))
    .limit(1);

  return NextResponse.json(activeShift[0] || null);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { action, cashAtOpen } = await req.json();

  await autoCloseExpiredShifts(roleInfo.hotelId);

  if (action === "open") {
    const [existingOpen] = await db
      .select({ id: shifts.id })
      .from(shifts)
      .where(and(eq(shifts.hotelId, roleInfo.hotelId), isNull(shifts.closedAt)))
      .limit(1);

    if (existingOpen) {
      return NextResponse.json({ error: "An active shift is already open" }, { status: 409 });
    }

    const [shift] = await db.insert(shifts).values({
      hotelId: roleInfo.hotelId,
      openedBy: roleInfo.userId || null,
      cashAtOpen: cashAtOpen || "0",
    }).returning();

    await logAudit({
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
      action: 'OPEN_SHIFT',
      entityType: 'shift',
      entityId: shift.id,
      newData: shift,
    });

    return NextResponse.json(shift);
  }

  if (action === "close") {
    const activeShift = await db
      .select()
      .from(shifts)
      .where(and(eq(shifts.hotelId, roleInfo.hotelId), isNull(shifts.closedAt)))
      .limit(1);

    if (!activeShift[0]) {
      return NextResponse.json({ error: "No active shift" }, { status: 400 });
    }

    const totals = await db
      .select({
        totalCash: sql<string>`sum(case when order_type = 'cash' then cast(total_amount as numeric) else 0 end)`,
        totalDigital: sql<string>`sum(case when order_type = 'digital' then cast(total_amount as numeric) else 0 end)`,
        orderCount: sql<number>`count(*)`,
      })
      .from(orders)
      .where(and(eq(orders.hotelId, roleInfo.hotelId), eq(orders.shiftId, activeShift[0].id)));

    const [closed] = await db
      .update(shifts)
      .set({
        closedAt: new Date(),
        closedBy: roleInfo.userId || null,
        totalCash: totals[0]?.totalCash || "0",
        totalDigital: totals[0]?.totalDigital || "0",
        totalOrders: totals[0]?.orderCount || 0,
      })
      .where(eq(shifts.id, activeShift[0].id))
      .returning();

    await logAudit({
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
      action: 'CLOSE_SHIFT',
      entityType: 'shift',
      entityId: closed.id,
      newData: closed,
    });

    return NextResponse.json(closed);
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
