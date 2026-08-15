import { NextResponse } from "next/server";
import { db } from "@/db";
import { recipeIngredients } from "@/db/schema";
import { eq } from "drizzle-orm";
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
    .update(recipeIngredients)
    .set(body)
    .where(eq(recipeIngredients.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "UPDATE_RECIPE_INGREDIENT",
    entityType: "recipe_ingredient",
    entityId: updated.id,
    newData: body,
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
    .delete(recipeIngredients)
    .where(eq(recipeIngredients.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "DELETE_RECIPE_INGREDIENT",
    entityType: "recipe_ingredient",
    entityId: deleted.id,
  });

  return NextResponse.json({ message: "Deleted", id: deleted.id });
}
