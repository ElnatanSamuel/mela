import { NextResponse } from "next/server";
import { db } from "@/db";
import { inventoryItems, hotelExpenses, recurringInventoryExpenses } from "@/db/schema";
import { eq, ilike, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const queryHotelId = searchParams.get("hotelId");
  const hotelId = roleInfo.role === "platform_admin" && queryHotelId ? queryHotelId : roleInfo.hotelId;
  const search = searchParams.get("search");

  let query = db
    .select()
    .from(inventoryItems)
    .where(eq(inventoryItems.hotelId, hotelId));

  if (search) {
    query = db
      .select()
      .from(inventoryItems)
      .where(and(
        eq(inventoryItems.hotelId, hotelId),
        ilike(inventoryItems.name, `%${search}%`),
      ));
  }

  const items = await query.orderBy(inventoryItems.name);
  return NextResponse.json(items);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name, unit, stockQuantity, lowStockThreshold, unitPrice, recurrence } = await req.json();

  if (!name || !unit) {
    return NextResponse.json({ error: "name and unit are required" }, { status: 400 });
  }

  const parsedPrice = parseFloat(String(unitPrice || "0"));
  const safePrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice.toFixed(2) : "0.00";
  const parsedQty = parseFloat(String(stockQuantity || "0"));
  const safeQty = Number.isFinite(parsedQty) && parsedQty >= 0 ? parsedQty : 0;
  const hotelId = roleInfo.hotelId;

  const item = await db.transaction(async (tx) => {
    const [created] = await tx.insert(inventoryItems).values({
      hotelId,
      name,
      unit,
      stockQuantity: safeQty.toFixed(2),
      unitPrice: safePrice,
      lowStockThreshold: lowStockThreshold ?? "0",
    }).returning();

    const totalCost = safeQty * parseFloat(safePrice);
    if (totalCost > 0) {
      await tx.insert(hotelExpenses).values({
        hotelId,
        category: "inventory",
        title: `${name} (${safeQty} ${unit})`,
        amount: totalCost.toFixed(2),
        paidAt: new Date(),
      });
    }

    if (["daily", "weekly", "monthly"].includes(recurrence)) {
      const nextDue = new Date();
      if (recurrence === "daily") nextDue.setDate(nextDue.getDate() + 1);
      else if (recurrence === "monthly") nextDue.setMonth(nextDue.getMonth() + 1);
      else nextDue.setDate(nextDue.getDate() + 7);

      await tx.insert(recurringInventoryExpenses).values({
        hotelId,
        inventoryItemId: created.id,
        name,
        unit,
        quantity: (safeQty > 0 ? safeQty : 1).toFixed(2),
        unitCost: safePrice,
        frequency: recurrence,
        nextDueAt: nextDue,
        lastLoggedAt: totalCost > 0 ? new Date() : null,
      });
    }

    return created;
  });

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'CREATE_INVENTORY_ITEM',
    entityType: 'inventory_item',
    entityId: item.id,
    newData: item,
  });

  return NextResponse.json(item);
}
