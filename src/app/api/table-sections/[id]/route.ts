import { NextResponse } from "next/server";
import { db } from "@/db";
import { tableSections } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { name, priority } = await req.json();
  const updates: { name?: string; priority?: number } = {};

  if (typeof name === "string" && name.trim()) {
    updates.name = name.trim();
  }
  if (typeof priority === "number" && Number.isInteger(priority)) {
    updates.priority = priority;
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(tableSections)
    .set(updates)
    .where(and(eq(tableSections.id, id), eq(tableSections.hotelId, roleInfo.hotelId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "UPDATE_TABLE_SECTION",
    entityType: "table_section",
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
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const [deleted] = await db
    .delete(tableSections)
    .where(and(eq(tableSections.id, id), eq(tableSections.hotelId, roleInfo.hotelId)))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "DELETE_TABLE_SECTION",
    entityType: "table_section",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
