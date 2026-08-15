import { NextResponse } from "next/server";
import { db } from "@/db";
import { recipeIngredients, inventoryItems, menuItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const menuItemId = searchParams.get("menuItemId");
  const hotelIdParam = searchParams.get("hotelId");

  const roleInfo = await getUserRole();
  const hotelId = hotelIdParam || roleInfo?.hotelId;

  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (menuItemId) {
    const ingredients = await db
      .select({
        id: recipeIngredients.id,
        quantity: recipeIngredients.quantity,
        inventoryItemId: recipeIngredients.inventoryItemId,
        menuItemId: recipeIngredients.menuItemId,
        inventoryItemName: inventoryItems.name,
        inventoryItemUnit: inventoryItems.unit,
        currentStock: inventoryItems.stockQuantity,
      })
      .from(recipeIngredients)
      .innerJoin(inventoryItems, eq(recipeIngredients.inventoryItemId, inventoryItems.id))
      .where(eq(recipeIngredients.menuItemId, menuItemId));

    return NextResponse.json(ingredients);
  }

  const allIngredients = await db
    .select({
      id: recipeIngredients.id,
      quantity: recipeIngredients.quantity,
      inventoryItemId: recipeIngredients.inventoryItemId,
      menuItemId: recipeIngredients.menuItemId,
      inventoryItemName: inventoryItems.name,
      inventoryItemUnit: inventoryItems.unit,
      currentStock: inventoryItems.stockQuantity,
      menuItemName: menuItems.name,
    })
    .from(recipeIngredients)
    .innerJoin(inventoryItems, eq(recipeIngredients.inventoryItemId, inventoryItems.id))
    .innerJoin(menuItems, eq(recipeIngredients.menuItemId, menuItems.id))
    .where(eq(inventoryItems.hotelId, hotelId));

  return NextResponse.json(allIngredients);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role === "waiter" || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const { inventoryItemId, menuItemId, quantity } = body;

  if (!inventoryItemId || !menuItemId || !quantity) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const [newIngredient] = await db.insert(recipeIngredients).values({
    inventoryItemId,
    menuItemId,
    quantity: quantity.toString(),
  }).returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "CREATE_RECIPE_INGREDIENT",
    entityType: "recipe_ingredient",
    entityId: newIngredient.id,
    newData: { inventoryItemId, menuItemId, quantity },
  });

  return NextResponse.json(newIngredient);
}
