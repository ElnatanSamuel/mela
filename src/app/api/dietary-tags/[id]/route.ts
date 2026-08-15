import { NextResponse } from "next/server";
import { db } from "@/db";
import { dietaryTags } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role === "waiter" || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  const [updated] = await db
    .update(dietaryTags)
    .set(body)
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
  if (!roleInfo || roleInfo.role === "waiter" || !roleInfo.hotelId) {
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
