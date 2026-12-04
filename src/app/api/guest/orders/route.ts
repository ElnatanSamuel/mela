import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, menuItems, hotels, menuModifiers, transactions, promoCodes, tips, customerProfiles, loyaltyTransactions } from "@/db/schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { markTableOccupied } from "@/lib/table-status";
import { calculateOrderTotals } from "@/lib/order-pricing";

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

    const itemIds = Object.keys(cartItems);
    const dbItems = await db
      .select({ id: menuItems.id, price: menuItems.price })
      .from(menuItems)
      .where(and(eq(menuItems.hotelId, hotelId), inArray(menuItems.id, itemIds)));

    if (dbItems.length === 0) {
       return NextResponse.json({ error: "No valid items found" }, { status: 400 });
    }

    const [hotel] = await db.select().from(hotels).where(eq(hotels.id, hotelId)).limit(1);
    const settings = (hotel?.settings as any) || { vatRate: 0.15, serviceChargeRate: 0.10 };

    // Collect all modifier IDs to fetch prices
    const allModifierIds = new Set<string>();
    for (const entry of Object.values(cartItems)) {
      const e = entry as any;
      if (e.modifiers) {
        for (const m of e.modifiers) allModifierIds.add(m.id);
      }
    }

    let modifierPrices: Record<string, string> = {};
    if (allModifierIds.size > 0) {
      const modResults = await db
        .select({ id: menuModifiers.id, priceModifier: menuModifiers.priceModifier })
        .from(menuModifiers)
        .where(inArray(menuModifiers.id, [...allModifierIds]));
      for (const m of modResults) {
        modifierPrices[m.id] = m.priceModifier;
      }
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

    let validPromo: { id: string; discountType: string; discountValue: number } | null = null;
    if (promoCodeId) {
      const [promo] = await db
        .select()
        .from(promoCodes)
        .where(and(eq(promoCodes.id, promoCodeId), eq(promoCodes.hotelId, hotelId)))
        .limit(1);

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

    const newOrder = await db.transaction(async (tx) => {
      const [created] = await tx.insert(orders).values({
        hotelId,
        tableId,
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

      if (validPromoId) {
        await tx
          .update(promoCodes)
          .set({
            usedCount: sql`${promoCodes.usedCount} + 1`,
          })
          .where(eq(promoCodes.id, validPromoId));
      }

      if (tip > 0) {
        await tx.insert(tips).values({
          orderId: created.id,
          hotelId,
          amount: tip.toFixed(2),
          method: orderType === "digital" ? "digital" : "cash",
        });
      }

      await tx.insert(orderItems).values(
        itemsToInsert.map(item => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          modifiers: JSON.stringify(item.modifiers),
          orderId: created.id,
        }))
      );

      if (customerPhone) {
        const [existingCustomer] = await tx
          .select()
          .from(customerProfiles)
          .where(and(eq(customerProfiles.hotelId, hotelId), eq(customerProfiles.phone, customerPhone)))
          .limit(1);

        const loyaltyPointsEarned = Math.floor(finalAmount / 10);
        let customerId = existingCustomer?.id;

        if (existingCustomer) {
          await tx
            .update(customerProfiles)
            .set({
              visitCount: sql`${customerProfiles.visitCount} + 1`,
              totalSpent: sql`${customerProfiles.totalSpent} + ${finalAmount.toFixed(2)}`,
              lastVisit: new Date(),
              loyaltyPoints: sql`${customerProfiles.loyaltyPoints} + ${loyaltyPointsEarned}`,
            })
            .where(eq(customerProfiles.id, existingCustomer.id));
        } else {
          const [insertedCustomer] = await tx
            .insert(customerProfiles)
            .values({
              hotelId,
              phone: customerPhone,
              visitCount: 1,
              totalSpent: finalAmount.toFixed(2),
              lastVisit: new Date(),
              loyaltyPoints: loyaltyPointsEarned,
            })
            .returning({ id: customerProfiles.id });
          customerId = insertedCustomer?.id;
        }

        if (loyaltyPointsEarned > 0 && customerId) {
          await tx.insert(loyaltyTransactions).values({
            customerId,
            points: loyaltyPointsEarned,
            type: "earn",
            reference: `Order ${created.id.slice(0, 8)}`,
          });
        }
      }

      return created;
    });

    await logAudit({
      hotelId,
      userId: null,
      action: 'CREATE_ORDER',
      entityType: 'order',
      entityId: newOrder.id,
      newData: { totalAmount: finalAmount, orderType, tableId },
    });

    if (tableId) {
      await markTableOccupied(tableId);
    }

    return NextResponse.json(newOrder);
  } catch (err: any) {
    console.error("Order error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
