import { NextResponse } from "next/server";
import { db } from "@/db";
import { reservations, tables } from "@/db/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { getAddisDayBounds } from "@/lib/order-rules";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const queryHotelId = searchParams.get("hotelId");
  const hotelId = roleInfo.role === "platform_admin" && queryHotelId ? queryHotelId : roleInfo.hotelId;
  const date = searchParams.get("date");

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "date parameter required (YYYY-MM-DD)" }, { status: 400 });
  }

  const { dayStart: startDate, dayEnd } = getAddisDayBounds(date);
  const endDate = new Date(dayEnd.getTime() - 1);

  const records = await db
    .select({
      id: reservations.id,
      hotelId: reservations.hotelId,
      tableId: reservations.tableId,
      customerName: reservations.customerName,
      customerPhone: reservations.customerPhone,
      guestCount: reservations.guestCount,
      reservationDate: reservations.reservationDate,
      startTime: reservations.startTime,
      endTime: reservations.endTime,
      status: reservations.status,
      notes: reservations.notes,
      createdAt: reservations.createdAt,
      tableNumber: tables.tableNumber,
    })
    .from(reservations)
    .leftJoin(tables, eq(reservations.tableId, tables.id))
    .where(and(
      eq(reservations.hotelId, hotelId),
      gte(reservations.reservationDate, startDate),
      lte(reservations.reservationDate, endDate),
    ))
    .orderBy(reservations.startTime);

  return NextResponse.json(records);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { tableId, customerName, customerPhone, guestCount, reservationDate, startTime, endTime, notes } = await req.json();

  if (!customerName || !customerPhone || !guestCount || !reservationDate || !startTime || !endTime) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (tableId) {
    const [table] = await db
      .select({ id: tables.id })
      .from(tables)
      .where(and(eq(tables.id, tableId), eq(tables.hotelId, roleInfo.hotelId)))
      .limit(1);
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }
  }

  const [reservation] = await db.insert(reservations).values({
    hotelId: roleInfo.hotelId,
    tableId: tableId || null,
    customerName,
    customerPhone,
    guestCount,
    reservationDate: new Date(reservationDate),
    startTime: new Date(startTime),
    endTime: new Date(endTime),
    notes: notes || null,
  }).returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'CREATE_RESERVATION',
    entityType: 'reservation',
    entityId: reservation.id,
    newData: reservation,
  });

  return NextResponse.json(reservation);
}
