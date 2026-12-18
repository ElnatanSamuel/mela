import { NextResponse } from "next/server";
import { db } from "@/db";
import { shifts } from "@/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { autoCloseExpiredShifts, getShiftOrderTotals } from "@/lib/shift-auto-close";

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
  if (!["owner", "manager", "biller", "platform_admin"].includes(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { action, cashAtOpen } = await req.json();

  await autoCloseExpiredShifts(roleInfo.hotelId);

  if (action === "open") {
    const parsedCash = cashAtOpen !== undefined && cashAtOpen !== "" ? Number(cashAtOpen) : 0;
    if (!Number.isFinite(parsedCash) || parsedCash < 0) {
      return NextResponse.json({ error: "Invalid cashAtOpen amount" }, { status: 400 });
    }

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
      cashAtOpen: parsedCash.toFixed(2),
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

    const totals = await getShiftOrderTotals(roleInfo.hotelId, activeShift[0].id);

    const [closed] = await db
      .update(shifts)
      .set({
        closedAt: new Date(),
        closedBy: roleInfo.userId || null,
        totalCash: totals.totalCash,
        totalDigital: totals.totalDigital,
        totalOrders: totals.orderCount,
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
