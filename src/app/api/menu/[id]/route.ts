import { NextResponse } from "next/server";
import { db } from "@/db";
import { menuItems } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources, sanitizeMenuItemInput } from "@/lib/menu-table-validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({
      error: `Forbidden: Role '${roleInfo.role}' cannot modify menu items.`
    }, { status: 403 });
  }

  const body = await req.json();
  const { id } = await params;

  const { data: allowedFields, error } = sanitizeMenuItemInput(body, { partial: true });
  if (error || !allowedFields || Object.keys(allowedFields).length === 0) {
    return NextResponse.json({ error: error || "No valid fields to update" }, { status: 400 });
  }

  const [updatedItem] = await db
    .update(menuItems)
    .set(allowedFields)
    .where(and(
      eq(menuItems.id, id),
      eq(menuItems.hotelId, roleInfo.hotelId)
    ))
    .returning();

  if (!updatedItem) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'UPDATE_MENU_ITEM',
    entityType: 'menu_item',
    entityId: id,
    newData: updatedItem,
  });

  return NextResponse.json(updatedItem);
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowedRoles = ['owner', 'manager', 'platform_admin'];
  if (!allowedRoles.includes(roleInfo.role)) {
    return NextResponse.json({ 
      error: `Forbidden: Role '${roleInfo.role}' cannot delete menu items.` 
    }, { status: 403 });
  }

  const { id } = await params;

  const [deletedItem] = await db
    .delete(menuItems)
    .where(and(
      eq(menuItems.id, id),
      eq(menuItems.hotelId, roleInfo.hotelId)
    ))
    .returning();

  if (!deletedItem) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'DELETE_MENU_ITEM',
    entityType: 'menu_item',
    entityId: id,
  });

  return NextResponse.json({ success: true });
}
