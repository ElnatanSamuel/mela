import { NextResponse } from "next/server";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const updates: {
    tableNumber?: string;
    capacity?: number;
    sectionId?: string | null;
    status?: "free" | "occupied" | "cleaning";
    statusChangedAt?: Date;
  } = {};

  if (body.tableNumber !== undefined) {
    if (typeof body.tableNumber !== "string" || !body.tableNumber.trim()) {
      return NextResponse.json({ error: "tableNumber required" }, { status: 400 });
    }
    updates.tableNumber = body.tableNumber.trim();
  }

  if (body.capacity !== undefined) {
    const cap = Number(body.capacity);
    if (!Number.isInteger(cap) || cap < 1) {
      return NextResponse.json({ error: "capacity must be a positive integer" }, { status: 400 });
    }
    updates.capacity = cap;
  }

  if (body.sectionId !== undefined) {
    updates.sectionId = typeof body.sectionId === "string" && body.sectionId ? body.sectionId : null;
  }

  if (body.status !== undefined) {
    if (!["free", "occupied", "cleaning"].includes(body.status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    updates.status = body.status;
    updates.statusChangedAt = new Date();
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(tables)
    .set(updates)
    .where(and(eq(tables.id, id), eq(tables.hotelId, roleInfo.hotelId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Table not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'UPDATE_TABLE',
    entityType: 'table',
    entityId: id,
    newData: updated,
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(tables)
      .where(and(eq(tables.id, id), eq(tables.hotelId, roleInfo.hotelId)))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    await logAudit({
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
      action: 'DELETE_TABLE',
      entityType: 'table',
      entityId: id,
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    if (err?.code === "23503") {
      return NextResponse.json(
        { error: "Cannot delete table with existing orders or reservations" },
        { status: 409 },
      );
    }
    throw err;
  }
}
