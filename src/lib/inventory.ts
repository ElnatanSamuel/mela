import { db } from "@/db";
import { inventoryItems, recipeIngredients } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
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
  const auditEntries: Array<{
    action: string;
    entityId: string;
    oldData: Record<string, unknown>;
    newData: Record<string, unknown>;
  }> = [];

  try {
    await db.transaction(async (tx) => {
      for (const recipe of recipes) {
        const needed = parseFloat(recipe.quantity) * quantity;

        const [updated] = await tx
          .update(inventoryItems)
          .set({
            stockQuantity: sql`ROUND((${inventoryItems.stockQuantity}::numeric - ${needed}), 2)::text`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(inventoryItems.id, recipe.inventoryItemId),
              sql`${inventoryItems.stockQuantity}::numeric >= ${needed}`
            )
          )
          .returning();

        if (!updated) {
          errors.push(`Insufficient ${recipe.itemName}: need ${needed}`);
          throw new Error("INSUFFICIENT_STOCK");
        }

        auditEntries.push({
          action: "DEDUCT_INVENTORY",
          entityId: recipe.inventoryItemId,
          oldData: { stockQuantity: recipe.stockQuantity },
          newData: {
            stockQuantity: updated.stockQuantity,
            menuItemId,
            quantityDeducted: needed,
            orderId,
          },
        });

        const threshold = parseFloat(updated.lowStockThreshold);
        const newStockNum = parseFloat(updated.stockQuantity);
        if (threshold > 0 && newStockNum <= threshold) {
          auditEntries.push({
            action: "LOW_STOCK_ALERT",
            entityId: recipe.inventoryItemId,
            oldData: {},
            newData: {
              stockQuantity: updated.stockQuantity,
              lowStockThreshold: updated.lowStockThreshold,
              itemName: recipe.itemName,
            },
          });
        }
      }
    });
  } catch (err) {
    if (err instanceof Error && err.message === "INSUFFICIENT_STOCK") {
      return { success: false, errors };
    }
    throw err;
  }

  for (const entry of auditEntries) {
    await logAudit({
      hotelId,
      userId: null,
      action: entry.action,
      entityType: "inventory_item",
      entityId: entry.entityId,
      oldData: entry.oldData,
      newData: entry.newData,
    });
  }

  return { success: true };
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

    const [updated] = await db
      .update(inventoryItems)
      .set({
        stockQuantity: sql`ROUND((${inventoryItems.stockQuantity}::numeric + ${toRestore}), 2)::text`,
        updatedAt: new Date(),
      })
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
          stockQuantity: updated.stockQuantity,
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
