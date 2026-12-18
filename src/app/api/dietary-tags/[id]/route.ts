import { NextResponse } from "next/server";
import { db } from "@/db";
import { dietaryTags } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !canManageHotelResources(roleInfo.role) || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  const updates: Partial<typeof dietaryTags.$inferInsert> = {};
  if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.slug === "string" && body.slug.trim()) updates.slug = body.slug.trim();
  if (typeof body.icon === "string") updates.icon = body.icon;
  if (typeof body.color === "string") updates.color = body.color;
  if (typeof body.isAllergen === "boolean") updates.isAllergen = body.isAllergen;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(dietaryTags)
    .set(updates)
    .where(
      and(
        eq(dietaryTags.id, id),
        eq(dietaryTags.hotelId, roleInfo.hotelId)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Tag not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "UPDATE_DIETARY_TAG",
    entityType: "dietary_tag",
    entityId: updated.id,
    newData: updated,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !canManageHotelResources(roleInfo.role) || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const [deleted] = await db
    .delete(dietaryTags)
    .where(
      and(
        eq(dietaryTags.id, id),
        eq(dietaryTags.hotelId, roleInfo.hotelId)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Tag not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "DELETE_DIETARY_TAG",
    entityType: "dietary_tag",
    entityId: deleted.id,
  });

  return NextResponse.json({ message: "Deleted", id: deleted.id });
}
