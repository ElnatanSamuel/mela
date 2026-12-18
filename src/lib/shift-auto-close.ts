import { db } from "@/db";
import { shifts, staffAttendance, orders } from "@/db/schema";
import { and, eq, isNull, lt, sql } from "drizzle-orm";

const SHIFT_AUTO_CLOSE_MS = 24 * 60 * 60 * 1000;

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
    const [totals] = await db
      .select({
        totalCash: sql<string>`sum(case when order_type = 'cash' then cast(total_amount as numeric) else 0 end)`,
        totalDigital: sql<string>`sum(case when order_type = 'digital' then cast(total_amount as numeric) else 0 end)`,
        orderCount: sql<number>`count(*)`,
      })
      .from(orders)
      .where(and(eq(orders.hotelId, hotelId), eq(orders.shiftId, shift.id)));

    await db
      .update(shifts)
      .set({
        closedAt: new Date(shift.openedAt.getTime() + SHIFT_AUTO_CLOSE_MS),
        totalCash: totals?.totalCash || "0",
        totalDigital: totals?.totalDigital || "0",
        totalOrders: totals?.orderCount || 0,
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
