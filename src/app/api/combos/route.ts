import { NextResponse } from "next/server";
import { db } from "@/db";
import { combos, comboItems, menuItems } from "@/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const hotelIdParam = searchParams.get("hotelId");
  const roleInfo = await getUserRole();
  const hotelId = hotelIdParam || (roleInfo ? roleInfo.hotelId : null);

  if (!hotelId) {
    return NextResponse.json({ error: "hotelId required" }, { status: 400 });
  }

  const allCombos = await db
    .select({
      id: combos.id,
      name: combos.name,
      nameAm: combos.nameAm,
      description: combos.description,
      totalPrice: combos.totalPrice,
      isAvailable: combos.isAvailable,
      imageUrl: combos.imageUrl,
    })
    .from(combos)
    .where(and(eq(combos.hotelId, hotelId), eq(combos.isAvailable, true)))
    .orderBy(desc(combos.createdAt));

  if (allCombos.length === 0) {
    return NextResponse.json([]);
  }

  const comboIds = allCombos.map((c) => c.id);
  const allItems = await db
    .select({
      comboId: comboItems.comboId,
      menuItemId: comboItems.menuItemId,
      quantity: comboItems.quantity,
      name: menuItems.name,
      price: menuItems.price,
      isAvailable: menuItems.isAvailable,
    })
    .from(comboItems)
    .leftJoin(menuItems, eq(comboItems.menuItemId, menuItems.id))
    .where(inArray(comboItems.comboId, comboIds));

  const itemsByCombo = new Map<string, typeof allItems>();
  for (const item of allItems) {
    const list = itemsByCombo.get(item.comboId) || [];
    list.push(item);
    itemsByCombo.set(item.comboId, list);
  }

  const result = allCombos.map((combo) => {
    const items = itemsByCombo.get(combo.id) || [];
    const regularTotal = items.reduce(
      (sum, item) => sum + parseFloat(item.price || "0") * item.quantity,
      0,
    );
    const savings = Math.max(0, regularTotal - parseFloat(combo.totalPrice));
    const allItemsAvailable =
      items.length > 0 && items.every((item) => item.isAvailable === true);
    return {
      ...combo,
      isAvailable: combo.isAvailable && allItemsAvailable,
      items,
      savings: Math.round(savings),
    };
  });

  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, totalPrice, itemIds, quantities } = body;

  if (!name || !totalPrice || !Array.isArray(itemIds) || itemIds.length === 0) {
    return NextResponse.json({ error: "name, totalPrice, and itemIds required" }, { status: 400 });
  }

  const uniqueItemIds = [...new Set(itemIds.filter((id): id is string => typeof id === "string"))];
  const ownedItems = await db
    .select({ id: menuItems.id })
    .from(menuItems)
    .where(and(eq(menuItems.hotelId, roleInfo.hotelId), inArray(menuItems.id, uniqueItemIds)));

  if (ownedItems.length !== uniqueItemIds.length) {
    return NextResponse.json({ error: "One or more menu items not found" }, { status: 404 });
  }

  const combo = await db.transaction(async (tx) => {
    const [created] = await tx.insert(combos).values({
      hotelId: roleInfo.hotelId!,
      name: String(name).trim(),
      totalPrice: String(totalPrice),
      isAvailable: true,
    }).returning();

    await tx.insert(comboItems).values(
      uniqueItemIds.map((itemId, idx) => ({
        comboId: created.id,
        menuItemId: itemId,
        quantity: Math.max(1, Math.trunc(Number(quantities?.[idx]) || 1)),
      })),
    );

    return created;
  });

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'CREATE_COMBO',
    entityType: 'combo',
    entityId: combo.id,
    newData: combo,
  });

  return NextResponse.json(combo);
}
