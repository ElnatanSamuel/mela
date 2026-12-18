import { NextResponse } from "next/server";
import { db } from "@/db";
import { recipeIngredients, menuItems, inventoryItems } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

async function findOwnedRecipeIngredient(id: string, hotelId: string) {
  const [row] = await db
    .select({ id: recipeIngredients.id })
    .from(recipeIngredients)
    .innerJoin(menuItems, eq(recipeIngredients.menuItemId, menuItems.id))
    .innerJoin(inventoryItems, eq(recipeIngredients.inventoryItemId, inventoryItems.id))
    .where(
      and(
        eq(recipeIngredients.id, id),
        eq(menuItems.hotelId, hotelId),
        eq(inventoryItems.hotelId, hotelId),
      ),
    )
    .limit(1);
  return row;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !canManageHotelResources(roleInfo.role) || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const owned = await findOwnedRecipeIngredient(id, roleInfo.hotelId);
  if (!owned) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsedQty = Number(body.quantity);
  if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
    return NextResponse.json({ error: "Valid positive quantity required" }, { status: 400 });
  }

  const [updated] = await db
    .update(recipeIngredients)
    .set({ quantity: parsedQty.toString() })
    .where(eq(recipeIngredients.id, id))
    .returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "UPDATE_RECIPE_INGREDIENT",
    entityType: "recipe_ingredient",
    entityId: updated.id,
    newData: { quantity: updated.quantity },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !canManageHotelResources(roleInfo.role) || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const owned = await findOwnedRecipeIngredient(id, roleInfo.hotelId);
  if (!owned) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [deleted] = await db
    .delete(recipeIngredients)
    .where(eq(recipeIngredients.id, id))
    .returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "DELETE_RECIPE_INGREDIENT",
    entityType: "recipe_ingredient",
    entityId: deleted.id,
  });

  return NextResponse.json({ message: "Deleted", id: deleted.id });
}
