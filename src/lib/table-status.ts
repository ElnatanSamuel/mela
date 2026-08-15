import { db } from "@/db";
import { tables, orders } from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";

export async function markTableOccupied(tableId: string): Promise<void> {
  await db
    .update(tables)
    .set({ status: "occupied", statusChangedAt: new Date() })
    .where(eq(tables.id, tableId));
}

export async function markTableCleaning(tableId: string): Promise<void> {
  await db
    .update(tables)
    .set({ status: "cleaning", statusChangedAt: new Date() })
    .where(eq(tables.id, tableId));
}

export async function markTableFree(tableId: string): Promise<void> {
  await db
    .update(tables)
    .set({ status: "free", statusChangedAt: new Date() })
    .where(eq(tables.id, tableId));
}

export async function checkAndMarkTableIfNeeded(orderId: string, _hotelId?: string): Promise<void> {
  const [order] = await db
    .select({ tableId: orders.tableId, status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order?.tableId) return;

  const terminalStatuses = ["completed", "cancelled"];

  if (terminalStatuses.includes(order.status)) {
    const activeOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.tableId, order.tableId),
          inArray(orders.status, ["pending", "confirmed", "preparing", "served"])
        )
      )
      .limit(1);

    if (activeOrders.length === 0) {
      await markTableCleaning(order.tableId);
    }
  }
}
