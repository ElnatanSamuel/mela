import { db } from "@/db";
import { inventoryItems, recipeIngredients } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAudit } from "@/lib/audit";

export async function deductInventory(params: {
  hotelId: string;
  menuItemId: string;
  quantity: number;
  orderId?: string;
}): Promise<{ success: boolean; errors?: string[] }> {
  const { hotelId, menuItemId, quantity, orderId } = params;

  const recipes = await db
    .select({
      id: recipeIngredients.id,
      quantity: recipeIngredients.quantity,
      inventoryItemId: recipeIngredients.inventoryItemId,
      stockQuantity: inventoryItems.stockQuantity,
      itemName: inventoryItems.name,
    })
    .from(recipeIngredients)
    .innerJoin(inventoryItems, eq(recipeIngredients.inventoryItemId, inventoryItems.id))
    .where(eq(recipeIngredients.menuItemId, menuItemId));

  if (recipes.length === 0) return { success: true };

  const errors: string[] = [];

  for (const recipe of recipes) {
    const needed = parseFloat(recipe.quantity) * quantity;
    const current = parseFloat(recipe.stockQuantity);
    const newStock = current - needed;

    if (newStock < 0) {
      errors.push(`Insufficient ${recipe.itemName}: need ${needed}, have ${current}`);
      continue;
    }

    const [updated] = await db
      .update(inventoryItems)
      .set({ stockQuantity: newStock.toFixed(2), updatedAt: new Date() })
      .where(eq(inventoryItems.id, recipe.inventoryItemId))
      .returning();

    if (updated) {
      await logAudit({
        hotelId,
        userId: null,
        action: "DEDUCT_INVENTORY",
        entityType: "inventory_item",
        entityId: recipe.inventoryItemId,
        oldData: { stockQuantity: recipe.stockQuantity },
        newData: {
          stockQuantity: newStock.toFixed(2),
          menuItemId,
          quantityDeducted: needed,
          orderId,
        },
      });

      const threshold = parseFloat(updated.lowStockThreshold);
      if (threshold > 0 && newStock <= threshold) {
        await logAudit({
          hotelId,
          userId: null,
          action: "LOW_STOCK_ALERT",
          entityType: "inventory_item",
          entityId: recipe.inventoryItemId,
          newData: {
            stockQuantity: newStock.toFixed(2),
            lowStockThreshold: updated.lowStockThreshold,
            itemName: recipe.itemName,
          },
        });
      }
    }
  }

  if (errors.length > 0 && errors.length === recipes.length) {
    return { success: false, errors };
  }

  return { success: true, errors: errors.length > 0 ? errors : undefined };
}

export async function restoreInventory(params: {
  hotelId: string;
  menuItemId: string;
  quantity: number;
  orderId?: string;
}): Promise<void> {
  const { hotelId, menuItemId, quantity, orderId } = params;

  const recipes = await db
    .select({
      quantity: recipeIngredients.quantity,
      inventoryItemId: recipeIngredients.inventoryItemId,
      stockQuantity: inventoryItems.stockQuantity,
      itemName: inventoryItems.name,
    })
    .from(recipeIngredients)
    .innerJoin(inventoryItems, eq(recipeIngredients.inventoryItemId, inventoryItems.id))
    .where(eq(recipeIngredients.menuItemId, menuItemId));

  for (const recipe of recipes) {
    const toRestore = parseFloat(recipe.quantity) * quantity;
    const current = parseFloat(recipe.stockQuantity);
    const newStock = current + toRestore;

    const [updated] = await db
      .update(inventoryItems)
      .set({ stockQuantity: newStock.toFixed(2), updatedAt: new Date() })
      .where(eq(inventoryItems.id, recipe.inventoryItemId))
      .returning();

    if (updated) {
      await logAudit({
        hotelId,
        userId: null,
        action: "RESTORE_INVENTORY",
        entityType: "inventory_item",
        entityId: recipe.inventoryItemId,
        oldData: { stockQuantity: recipe.stockQuantity },
        newData: {
          stockQuantity: newStock.toFixed(2),
          menuItemId,
          quantityRestored: toRestore,
          orderId,
        },
      });
    }
  }
}

export async function checkStockAvailability(params: {
  hotelId: string;
  items: { menuItemId: string; quantity: number }[];
}): Promise<{ available: boolean; shortages: string[] }> {
  const shortages: string[] = [];

  for (const item of params.items) {
    const recipes = await db
      .select({
        quantity: recipeIngredients.quantity,
        stockQuantity: inventoryItems.stockQuantity,
        itemName: inventoryItems.name,
      })
      .from(recipeIngredients)
      .innerJoin(inventoryItems, eq(recipeIngredients.inventoryItemId, inventoryItems.id))
      .where(eq(recipeIngredients.menuItemId, item.menuItemId));

    for (const recipe of recipes) {
      const needed = parseFloat(recipe.quantity) * item.quantity;
      const available = parseFloat(recipe.stockQuantity);
      if (needed > available) {
        shortages.push(`${recipe.itemName}: need ${needed}, have ${available}`);
      }
    }
  }

  return { available: shortages.length === 0, shortages };
}
