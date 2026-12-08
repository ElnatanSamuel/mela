import { NextResponse } from "next/server";
import { db } from "@/db";
import { combos, comboItems } from "@/db/schema";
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
  const body = await req.json();

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
  if (body.totalPrice !== undefined) {
    const price = Number(body.totalPrice);
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "Invalid totalPrice" }, { status: 400 });
    }
    updates.totalPrice = price.toFixed(2);
  }
  if (typeof body.isAvailable === "boolean") updates.isAvailable = body.isAvailable;

  if (Object.keys(updates).length === 1) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(combos)
    .set(updates)
    .where(and(eq(combos.id, id), eq(combos.hotelId, roleInfo.hotelId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Combo not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'UPDATE_COMBO',
    entityType: 'combo',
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
  const deletedCombo = await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(combos)
      .where(and(eq(combos.id, id), eq(combos.hotelId, roleInfo.hotelId!)))
      .returning({ id: combos.id });
    if (!deleted) return null;
    await tx.delete(comboItems).where(eq(comboItems.comboId, id));
    return deleted;
  });

  if (!deletedCombo) {
    return NextResponse.json({ error: "Combo not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'DELETE_COMBO',
    entityType: 'combo',
    entityId: id,
  });

  return NextResponse.json({ success: true });
}
