import { db } from "@/db";
import { shifts, staffAttendance, orders } from "@/db/schema";
import { and, eq, isNull, lt, ne, sql } from "drizzle-orm";

const SHIFT_AUTO_CLOSE_MS = 24 * 60 * 60 * 1000;

/**
 * Computes collected cash, digital, and paid order counts for a shift (excluding cancelled/unpaid orders).
 */
export async function getShiftOrderTotals(hotelId: string, shiftId: string) {
  const [totals] = await db
    .select({
      totalCash: sql<string>`coalesce(sum(case when order_type = 'cash' then cast(total_amount as numeric) else 0 end), 0)`,
      totalDigital: sql<string>`coalesce(sum(case when order_type = 'digital' then cast(total_amount as numeric) else 0 end), 0)`,
      orderCount: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        eq(orders.shiftId, shiftId),
        eq(orders.paymentStatus, "paid"),
        ne(orders.status, "cancelled")
      )
    );

  return {
    totalCash: totals?.totalCash || "0",
    totalDigital: totals?.totalDigital || "0",
    orderCount: totals?.orderCount || 0,
  };
}

/**
 * Auto-closes hotel shifts and staff attendance records that have been open for 24+ hours.
 */
export async function autoCloseExpiredShifts(hotelId: string): Promise<void> {
  const cutoff = new Date(Date.now() - SHIFT_AUTO_CLOSE_MS);

  const expiredShifts = await db
    .select({
      id: shifts.id,
      openedAt: shifts.openedAt,
      notes: shifts.notes,
    })
    .from(shifts)
    .where(and(eq(shifts.hotelId, hotelId), isNull(shifts.closedAt), lt(shifts.openedAt, cutoff)));

  for (const shift of expiredShifts) {
    const totals = await getShiftOrderTotals(hotelId, shift.id);

    await db
      .update(shifts)
      .set({
        closedAt: new Date(shift.openedAt.getTime() + SHIFT_AUTO_CLOSE_MS),
        totalCash: totals.totalCash,
        totalDigital: totals.totalDigital,
        totalOrders: totals.orderCount,
        notes: shift.notes ? `${shift.notes} (Auto-closed after 24h)` : "Auto-closed after 24h",
      })
      .where(and(eq(shifts.id, shift.id), isNull(shifts.closedAt)));
  }

  await db
    .update(staffAttendance)
    .set({
      clockOut: sql`${staffAttendance.clockIn} + interval '24 hours'`,
    })
    .where(
      and(
        eq(staffAttendance.hotelId, hotelId),
        isNull(staffAttendance.clockOut),
        lt(staffAttendance.clockIn, cutoff)
      )
    );
}
