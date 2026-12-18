import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, menuItems, hotels, receiptSettings, customerProfiles } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: orderId } = await params;

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const [hotel] = await db
      .select({
        name: hotels.name,
        logoUrl: hotels.logoUrl,
        location: hotels.location,
        phone: hotels.phone,
      })
      .from(hotels)
      .where(eq(hotels.id, order.hotelId))
      .limit(1);

    const items = await db
      .select({
        name: menuItems.name,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        modifiers: orderItems.modifiers,
        status: orderItems.status,
      })
      .from(orderItems)
      .leftJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
      .where(eq(orderItems.orderId, orderId));

    const [settings] = await db
      .select()
      .from(receiptSettings)
      .where(eq(receiptSettings.hotelId, order.hotelId))
      .limit(1);

    // Fetch minimal loyalty summary if phone exists (never expose internal notes)
    let customerProfile = null;
    if (order.customerPhone) {
      const [profile] = await db
        .select({
          visitCount: customerProfiles.visitCount,
          loyaltyPoints: customerProfiles.loyaltyPoints,
        })
        .from(customerProfiles)
        .where(and(
          eq(customerProfiles.hotelId, order.hotelId),
          eq(customerProfiles.phone, order.customerPhone)
        ))
        .limit(1);
      if (profile) customerProfile = profile;
    }

    return NextResponse.json({
      order: {
        id: order.id,
        tableId: order.tableId,
        totalAmount: order.totalAmount,
        vatAmount: order.vatAmount,
        serviceCharge: order.serviceCharge,
        discountAmount: order.discountAmount,
        tipAmount: order.tipAmount,
        status: order.status,
        paymentStatus: order.paymentStatus,
        orderType: order.orderType,
        createdAt: order.createdAt,
        customerPhone: order.customerPhone
          ? `***${order.customerPhone.slice(-4)}`
          : null,
      },
      hotel: hotel || null,
      items: items.map((i) => ({
        name: i.name || "Item",
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        modifiers: Array.isArray(i.modifiers) ? i.modifiers : [],
        status: i.status,
      })),
      receiptSettings: settings || {
        headerText: "Thank you!",
        footerText: "Visit again!",
        showLogo: true,
        showVat: true,
        showServiceCharge: true,
        showItemStatus: false,
      },
      customerProfile,
    });
  } catch (err: any) {
    console.error("Guest receipt error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
