import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, menuItems, hotels, menuModifiers, promoCodes, tips, tables, shifts, tableAssignments, combos, comboItems } from "@/db/schema";
import { eq, and, inArray, notInArray, sql, or, lt, isNull, ne, desc } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { markTableOccupied } from "@/lib/table-status";
import { calculateOrderTotals } from "@/lib/order-pricing";
import { signGuestOrderToken } from "@/lib/kitchen-auth";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const hotelId = searchParams.get("hotelId");
    const tableId = searchParams.get("tableId");

    if (!hotelId || !tableId || tableId === "default") {
      return NextResponse.json([]);
    }

    const activeOrders = await db
      .select({
        id: orders.id,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        orderType: orders.orderType,
        totalAmount: orders.totalAmount,
        vatAmount: orders.vatAmount,
        serviceCharge: orders.serviceCharge,
        discountAmount: orders.discountAmount,
        tipAmount: orders.tipAmount,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(
        and(
          eq(orders.hotelId, hotelId),
          eq(orders.tableId, tableId),
          notInArray(orders.status, ["completed", "cancelled"]),
        ),
      )
      .orderBy(desc(orders.createdAt));

    if (activeOrders.length === 0) {
      return NextResponse.json([]);
    }

    const orderIds = activeOrders.map((o) => o.id);
    const items = await db
      .select({
        orderId: orderItems.orderId,
        name: menuItems.name,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
      })
      .from(orderItems)
      .leftJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
      .where(inArray(orderItems.orderId, orderIds));

    const itemsByOrder = new Map<string, { name: string; quantity: number; unitPrice: string }[]>();
    for (const item of items) {
      const list = itemsByOrder.get(item.orderId) || [];
      list.push({
        name: item.name || "Item",
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });
      itemsByOrder.set(item.orderId, list);
    }

    return NextResponse.json(
      activeOrders.map((o) => ({
        ...o,
        items: itemsByOrder.get(o.id) || [],
      })),
    );
  } catch (err) {
    console.error("Get table orders error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { hotelId, tableId, cartItems, orderType, promoCodeId, tipAmount, customerPhone } = await req.json();

    if (!hotelId || !tableId || !cartItems || Object.keys(cartItems).length === 0) {
      console.error("Guest order: invalid data", { hotelId, tableId, cartItemsKeys: cartItems ? Object.keys(cartItems) : null });
      return NextResponse.json({ error: "Invalid order data" }, { status: 400 });
    }

    const parsedTip = tipAmount !== undefined && tipAmount !== null ? Number(tipAmount) : 0;
    if (!Number.isFinite(parsedTip) || parsedTip < 0) {
      return NextResponse.json({ error: "Invalid tip amount" }, { status: 400 });
    }

    for (const entry of Object.values(cartItems)) {
      const qty = (entry as any)?.qty ?? 1;
      if (!Number.isInteger(qty) || qty <= 0 || qty > 100) {
        return NextResponse.json({ error: "Invalid item quantity" }, { status: 400 });
      }
    }

    const rawKeys = Object.keys(cartItems);
    const regularItemIds = rawKeys.filter((k) => !k.startsWith("combo:"));
    const comboIds = rawKeys
      .filter((k) => k.startsWith("combo:"))
      .map((k) => k.slice(6));

    // Collect all modifier IDs to fetch prices
    const allModifierIds = new Set<string>();
    for (const entry of Object.values(cartItems)) {
      const e = entry as any;
      if (e.modifiers) {
        for (const m of e.modifiers) allModifierIds.add(m.id);
      }
    }

    const [dbItems, dbCombos, dbComboItems, hotelRows, tableRows, modResults, promoRows, activeShiftRows, waiterAssignmentRows] = await Promise.all([
      regularItemIds.length > 0
        ? db
            .select({ id: menuItems.id, price: menuItems.price })
            .from(menuItems)
            .where(
              and(
                eq(menuItems.hotelId, hotelId),
                eq(menuItems.isAvailable, true),
                inArray(menuItems.id, regularItemIds),
              ),
            )
        : Promise.resolve([]),
      comboIds.length > 0
        ? db
            .select({ id: combos.id, totalPrice: combos.totalPrice })
            .from(combos)
            .where(
              and(
                eq(combos.hotelId, hotelId),
                eq(combos.isAvailable, true),
                inArray(combos.id, comboIds),
              ),
            )
        : Promise.resolve([]),
      comboIds.length > 0
        ? db
            .select({
              comboId: comboItems.comboId,
              menuItemId: comboItems.menuItemId,
              quantity: comboItems.quantity,
              price: menuItems.price,
              isAvailable: menuItems.isAvailable,
            })
            .from(comboItems)
            .innerJoin(menuItems, eq(comboItems.menuItemId, menuItems.id))
            .where(inArray(comboItems.comboId, comboIds))
        : Promise.resolve([]),
      db
        .select({
          settings: hotels.settings,
          status: hotels.status,
          subscriptionStatus: hotels.subscriptionStatus,
        })
        .from(hotels)
        .where(eq(hotels.id, hotelId))
        .limit(1),
      db
        .select({ id: tables.id })
        .from(tables)
        .where(and(eq(tables.id, tableId), eq(tables.hotelId, hotelId)))
        .limit(1),
      allModifierIds.size > 0
        ? db
            .select({ id: menuModifiers.id, priceModifier: menuModifiers.priceModifier })
            .from(menuModifiers)
            .innerJoin(menuItems, eq(menuModifiers.menuItemId, menuItems.id))
            .where(and(inArray(menuModifiers.id, [...allModifierIds]), eq(menuItems.hotelId, hotelId)))
        : Promise.resolve([]),
      promoCodeId
        ? db
            .select()
            .from(promoCodes)
            .where(and(eq(promoCodes.id, promoCodeId), eq(promoCodes.hotelId, hotelId)))
            .limit(1)
        : Promise.resolve([]),
      db
        .select({ id: shifts.id })
        .from(shifts)
        .where(and(eq(shifts.hotelId, hotelId), isNull(shifts.closedAt)))
        .limit(1),
      parsedTip > 0
        ? db
            .select({ id: tableAssignments.id })
            .from(tableAssignments)
            .where(and(eq(tableAssignments.hotelId, hotelId), eq(tableAssignments.tableId, tableId)))
            .limit(1)
        : Promise.resolve([]),
    ]);

    if (parsedTip > 0 && waiterAssignmentRows.length === 0) {
      return NextResponse.json({ error: "Tips are only available for tables with an assigned waiter" }, { status: 400 });
    }

    if (!hotelRows[0]) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }
    if (hotelRows[0].status !== "approved" || hotelRows[0].subscriptionStatus === "cancelled") {
      return NextResponse.json({ error: "Ordering is currently unavailable for this hotel" }, { status: 403 });
    }
    if (!tableRows[0]) {
      return NextResponse.json({ error: "Invalid table" }, { status: 400 });
    }
    if (dbItems.length !== regularItemIds.length) {
      return NextResponse.json({ error: "Some menu items are invalid or unavailable" }, { status: 400 });
    }
    if (dbCombos.length !== comboIds.length) {
      return NextResponse.json({ error: "Some meal deals are invalid or unavailable" }, { status: 400 });
    }

    for (const combo of dbCombos) {
      const cItems = dbComboItems.filter((ci) => ci.comboId === combo.id);
      if (cItems.length === 0 || cItems.some((ci) => !ci.isAvailable)) {
        return NextResponse.json(
          { error: "Some items in the selected meal deal are unavailable" },
          { status: 400 },
        );
      }
    }

    const hotel = hotelRows[0];
    const settings = (hotel?.settings as any) || { vatRate: 0.15, serviceChargeRate: 0.10 };

    const modifierPrices: Record<string, string> = {};
    for (const m of modResults) {
      modifierPrices[m.id] = m.priceModifier;
    }

    let subtotal = 0;
    const itemsToInsert = dbItems.map((dbItem) => {
      const entry = cartItems[dbItem.id] as any;
      const quantity = entry.qty || 1;
      const modifiers = entry.modifiers || [];
      const baseTotal = parseFloat(dbItem.price) * quantity;
      const modifierTotal = modifiers.reduce(
        (sum: number, m: any) => sum + parseFloat(modifierPrices[m.id] || "0") * quantity,
        0,
      );
      const itemTotal = baseTotal + modifierTotal;
      subtotal += itemTotal;
      return {
        menuItemId: dbItem.id,
        quantity,
        unitPrice: dbItem.price,
        modifiers: modifiers.map((m: any) => ({
          id: m.id,
          name: m.name,
          priceDelta: parseFloat(modifierPrices[m.id] || "0"),
        })),
      };
    });

    for (const combo of dbCombos) {
      const entry = cartItems[`combo:${combo.id}`] as any;
      const comboQty = entry?.qty || 1;
      const comboPrice = parseFloat(combo.totalPrice);
      subtotal += comboPrice * comboQty;

      const cItems = dbComboItems.filter((ci) => ci.comboId === combo.id);
      const regularTotal = cItems.reduce(
        (sum, ci) => sum + parseFloat(ci.price) * ci.quantity,
        0,
      );
      const ratio = regularTotal > 0 ? comboPrice / regularTotal : 0;

      for (const ci of cItems) {
        const effectiveUnitPrice =
          regularTotal > 0
            ? parseFloat(ci.price) * ratio
            : comboPrice / (ci.quantity * cItems.length);
        itemsToInsert.push({
          menuItemId: ci.menuItemId,
          quantity: ci.quantity * comboQty,
          unitPrice: effectiveUnitPrice.toFixed(2),
          modifiers: [],
        });
      }
    }

    let validPromo: { id: string; discountType: string; discountValue: number } | null = null;
    if (promoCodeId) {
      const [promo] = promoRows;

      if (!promo || !promo.isActive) {
        return NextResponse.json({ error: "Invalid or inactive promo code" }, { status: 400 });
      }
      const now = new Date();
      if (promo.validFrom && new Date(promo.validFrom) > now) {
        return NextResponse.json({ error: "Promo code is not yet valid" }, { status: 400 });
      }
      if (promo.validUntil && new Date(promo.validUntil) < now) {
        return NextResponse.json({ error: "Promo code has expired" }, { status: 400 });
      }
      if (promo.maxUses > 0 && promo.usedCount >= promo.maxUses) {
        return NextResponse.json({ error: "Promo code usage limit reached" }, { status: 400 });
      }
      const minOrder = parseFloat(promo.minOrderAmount || "0");
      if (minOrder > 0 && subtotal < minOrder) {
        return NextResponse.json({ error: "Order does not meet promo minimum" }, { status: 400 });
      }

      validPromo = {
        id: promo.id,
        discountType: promo.discountType,
        discountValue: parseFloat(promo.discountValue),
      };
    }

    const tip = parsedTip;
    const validPromoId = validPromo?.id || null;
    const { vatAmount, serviceCharge, discount, finalAmount } = calculateOrderTotals({
      subtotal,
      vatRate: settings.vatRate || 0,
      serviceChargeRate: settings.serviceChargeRate || 0,
      promo: validPromo,
      tipAmount: tip,
    });

    const activeShiftId = activeShiftRows[0]?.id || null;

    const newOrder = await db.transaction(async (tx) => {
      const [created] = await tx.insert(orders).values({
        hotelId,
        tableId,
        shiftId: activeShiftId,
        status: "pending",
        paymentStatus: "unpaid",
        orderType: orderType || "cash",
        totalAmount: finalAmount.toFixed(2),
        vatAmount: vatAmount.toFixed(2),
        serviceCharge: serviceCharge.toFixed(2),
        promoCodeId: validPromoId,
        discountAmount: discount.toFixed(2),
        tipAmount: tip.toFixed(2),
        customerPhone: customerPhone || null,
      }).returning();

      const txOps: Promise<unknown>[] = [
        tx.insert(orderItems).values(
          itemsToInsert.map(item => ({
            menuItemId: item.menuItemId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            modifiers: JSON.stringify(item.modifiers),
            orderId: created.id,
          }))
        ),
      ];

      if (validPromoId) {
        txOps.push(
          tx
            .update(promoCodes)
            .set({
              usedCount: sql`${promoCodes.usedCount} + 1`,
            })
            .where(
              and(
                eq(promoCodes.id, validPromoId),
                or(eq(promoCodes.maxUses, 0), lt(promoCodes.usedCount, promoCodes.maxUses))
              )
            )
            .returning({ id: promoCodes.id })
            .then((rows) => {
              if (rows.length === 0) {
                throw new Error("PROMO_LIMIT_REACHED");
              }
            })
        );
      }

      if (tip > 0) {
        txOps.push(
          tx.insert(tips).values({
            orderId: created.id,
            hotelId,
            amount: tip.toFixed(2),
            method: orderType === "digital" ? "digital" : "cash",
          })
        );
      }

      await Promise.all(txOps);

      return created;
    });

    void logAudit({
      hotelId,
      userId: null,
      action: 'CREATE_ORDER',
      entityType: 'order',
      entityId: newOrder.id,
      newData: { totalAmount: finalAmount, orderType, tableId },
    }).catch(() => {});

    if (tableId) {
      await markTableOccupied(tableId);
    }

    const guestToken = await signGuestOrderToken(newOrder.id, hotelId);
    const response = NextResponse.json(newOrder);
    response.cookies.set(`tona-guest-order-${newOrder.id}`, guestToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch (err: any) {
    if (err?.message === "PROMO_LIMIT_REACHED") {
      return NextResponse.json({ error: "Promo code usage limit reached" }, { status: 400 });
    }
    console.error("Order error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
