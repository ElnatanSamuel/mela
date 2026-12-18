import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  orders,
  orderItems,
  menuItems,
  hotels,
  receiptSettings,
  tables,
} from "@/db/schema";
import { eq, and, inArray, notInArray, asc } from "drizzle-orm";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const hotelId = searchParams.get("hotelId");
    const tableId = searchParams.get("tableId");

    if (!hotelId || !tableId || tableId === "default") {
      return NextResponse.json(
        { error: "Invalid hotel or table" },
        { status: 400 },
      );
    }

    const activeOrders = await db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.hotelId, hotelId),
          eq(orders.tableId, tableId),
          notInArray(orders.status, ["completed", "cancelled"]),
        ),
      )
      .orderBy(asc(orders.createdAt));

    if (activeOrders.length === 0) {
      return NextResponse.json(
        { error: "No active orders for this table" },
        { status: 404 },
      );
    }

    const orderIds = activeOrders.map((o) => o.id);

    const [[hotel], [table], items, [settings]] = await Promise.all([
      db
        .select({
          name: hotels.name,
          logoUrl: hotels.logoUrl,
          location: hotels.location,
          phone: hotels.phone,
        })
        .from(hotels)
        .where(eq(hotels.id, hotelId))
        .limit(1),
      db
        .select({ tableNumber: tables.tableNumber })
        .from(tables)
        .where(eq(tables.id, tableId))
        .limit(1),
      db
        .select({
          name: menuItems.name,
          quantity: orderItems.quantity,
          unitPrice: orderItems.unitPrice,
          modifiers: orderItems.modifiers,
          status: orderItems.status,
        })
        .from(orderItems)
        .leftJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
        .where(inArray(orderItems.orderId, orderIds)),
      db
        .select()
        .from(receiptSettings)
        .where(eq(receiptSettings.hotelId, hotelId))
        .limit(1),
    ]);

    const totalAmount = activeOrders.reduce(
      (sum, o) => sum + parseFloat(o.totalAmount || "0"),
      0,
    );
    const vatAmount = activeOrders.reduce(
      (sum, o) => sum + parseFloat(o.vatAmount || "0"),
      0,
    );
    const serviceCharge = activeOrders.reduce(
      (sum, o) => sum + parseFloat(o.serviceCharge || "0"),
      0,
    );
    const discountAmount = activeOrders.reduce(
      (sum, o) => sum + parseFloat(o.discountAmount || "0"),
      0,
    );
    const tipAmount = activeOrders.reduce(
      (sum, o) => sum + parseFloat(o.tipAmount || "0"),
      0,
    );

    const allPaid = activeOrders.every((o) => o.paymentStatus === "paid");
    const anyCash = activeOrders.some((o) => o.orderType === "cash");

    return NextResponse.json({
      order: {
        id: activeOrders[0].id,
        tableId,
        tableNumber: table?.tableNumber || null,
        ordersCount: activeOrders.length,
        totalAmount: totalAmount.toFixed(2),
        vatAmount: vatAmount.toFixed(2),
        serviceCharge: serviceCharge.toFixed(2),
        discountAmount: discountAmount.toFixed(2),
        tipAmount: tipAmount.toFixed(2),
        status: activeOrders[activeOrders.length - 1].status,
        paymentStatus: allPaid ? "paid" : "unpaid",
        orderType: anyCash ? "cash" : "digital",
        createdAt: activeOrders[0].createdAt,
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
    });
  } catch (err) {
    console.error("Combined guest bill error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
