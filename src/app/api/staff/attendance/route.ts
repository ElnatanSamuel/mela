import { NextResponse } from "next/server";
import { db } from "@/db";
import { staffAttendance, hotelUsers } from "@/db/schema";
import { eq, and, gte, lte, isNull, or } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getAddisDayBounds, getAddisMonthBounds } from "@/lib/order-rules";
import { autoCloseExpiredShifts } from "@/lib/shift-auto-close";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const queryHotelId = searchParams.get("hotelId");
  const hotelId = roleInfo.role === "platform_admin" && queryHotelId ? queryHotelId : roleInfo.hotelId;
  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const date = searchParams.get("date");
  const month = searchParams.get("month");
  const userId = searchParams.get("userId");

  if (!date && !month) {
    return NextResponse.json({ error: "date (YYYY-MM-DD) or month (YYYY-MM) parameter required" }, { status: 400 });
  }

  await autoCloseExpiredShifts(hotelId);

  let startDate: Date;
  let endDate: Date;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const bounds = getAddisMonthBounds(month);
    startDate = bounds.start;
    endDate = bounds.end;
  } else if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const bounds = getAddisDayBounds(date);
    startDate = bounds.dayStart;
    endDate = new Date(bounds.dayEnd.getTime() - 1);
  } else {
    return NextResponse.json({ error: "Invalid date or month format" }, { status: 400 });
  }

  const dateFilter = and(
    gte(staffAttendance.clockIn, startDate),
    lte(staffAttendance.clockIn, endDate),
  );
  const conditions = [
    eq(staffAttendance.hotelId, hotelId),
    userId ? or(dateFilter, isNull(staffAttendance.clockOut))! : dateFilter,
  ];
  if (userId) {
    conditions.push(eq(staffAttendance.userId, userId));
  }

  const records = await db
    .select({
      id: staffAttendance.id,
      userId: staffAttendance.userId,
      clockIn: staffAttendance.clockIn,
      clockOut: staffAttendance.clockOut,
      shiftId: staffAttendance.shiftId,
      createdAt: staffAttendance.createdAt,
    })
    .from(staffAttendance)
    .where(and(...conditions))
    .orderBy(staffAttendance.clockIn);

  const userIds = [...new Set(records.map((r) => r.userId))];

  const users = await db
    .select({
      userId: hotelUsers.userId,
      role: hotelUsers.role,
    })
    .from(hotelUsers)
    .where(and(
      eq(hotelUsers.hotelId, hotelId),
    ));

  const userMap = new Map(users.map((u) => [u.userId, u.role]));

  const result = records.map((r) => {
    const duration = r.clockOut
      ? Math.round((new Date(r.clockOut).getTime() - new Date(r.clockIn).getTime()) / 60000)
      : null;
    return {
      ...r,
      role: userMap.get(r.userId) || null,
      durationMinutes: duration,
    };
  });

  return NextResponse.json(result);
}
