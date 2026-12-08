import { NextResponse } from "next/server";
import { db } from "@/db";
import { reservations } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();

  const allowedStatuses = ["pending", "confirmed", "seated", "cancelled", "no_show"];
  const allowedFields = ["customerName", "customerPhone", "guestCount", "startTime", "endTime", "notes", "tableId", "status"];

  const updateData: Record<string, string | number | null> = {};

  for (const key of allowedFields) {
    if (body[key] !== undefined) {
      if (key === "status" && !allowedStatuses.includes(body[key])) {
        return NextResponse.json({ error: `Invalid status: ${body[key]}` }, { status: 400 });
      }
      updateData[key] = body[key];
    }
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(reservations)
    .set(updateData)
    .where(and(eq(reservations.id, id), eq(reservations.hotelId, roleInfo.hotelId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'UPDATE_RESERVATION',
    entityType: 'reservation',
    entityId: id,
    newData: updated,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [deleted] = await db
    .delete(reservations)
    .where(and(eq(reservations.id, id), eq(reservations.hotelId, roleInfo.hotelId)))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'DELETE_RESERVATION',
    entityType: 'reservation',
    entityId: id,
  });

  return NextResponse.json(deleted);
}
