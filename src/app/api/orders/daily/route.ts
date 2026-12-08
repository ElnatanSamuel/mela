import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  orders,
  tables,
  transactions,
  orderItems,
  menuItems,
} from "@/db/schema";
import { eq, and, gte, lt, desc, inArray, sql } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getAddisDateString, getAddisDayBounds } from "@/lib/order-rules";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo?.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!["owner", "manager", "biller", "platform_admin"].includes(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const hotelId = roleInfo.hotelId;
  const { searchParams } = new URL(req.url);
  const dateParam = searchParams.get("date");
  const dateStr =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : getAddisDateString();

  const { dayStart, dayEnd } = getAddisDayBounds(dateStr);

  const thirtyDaysAgo = new Date(
    getAddisDayBounds(getAddisDateString()).dayStart.getTime() -
      30 * 24 * 60 * 60 * 1000
  );

  const addisDateExpr = sql`to_char(${orders.createdAt} AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Addis_Ababa', 'YYYY-MM-DD')`;

  const [dailySummaries, dayOrders] = await Promise.all([
    db
      .select({
        date: sql<string>`${addisDateExpr}`,
        orderCount: sql<number>`count(*) filter (where ${orders.status} != 'cancelled')::int`,
        totalIncome: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.status} != 'cancelled'), 0)::text`,
        paidIncome: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.status} != 'cancelled' and ${orders.paymentStatus} = 'paid'), 0)::text`,
        cashIncome: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.status} != 'cancelled' and ${orders.paymentStatus} = 'paid' and ${orders.orderType} = 'cash'), 0)::text`,
        digitalIncome: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.status} != 'cancelled' and ${orders.paymentStatus} = 'paid' and ${orders.orderType} = 'digital'), 0)::text`,
      })
      .from(orders)
      .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, thirtyDaysAgo)))
      .groupBy(addisDateExpr)
      .orderBy(sql`${addisDateExpr} desc`),

    db
      .select({
        id: orders.id,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        orderType: orders.orderType,
        totalAmount: orders.totalAmount,
        vatAmount: orders.vatAmount,
        serviceCharge: orders.serviceCharge,
        tipAmount: orders.tipAmount,
        discountAmount: orders.discountAmount,
        createdAt: orders.createdAt,
        customerPhone: orders.customerPhone,
        paymentProofUrl: orders.paymentProofUrl,
        ocrAmount: orders.ocrAmount,
        ocrStatus: orders.ocrStatus,
        tableId: orders.tableId,
        tableNumber: tables.tableNumber,
        transactionId: sql<string | null>`
          (SELECT ${transactions.id} FROM ${transactions}
           WHERE ${transactions.orderId} = ${orders.id}
             AND ${transactions.status} = 'success'
           LIMIT 1)
        `,
      })
      .from(orders)
      .leftJoin(tables, eq(orders.tableId, tables.id))
      .where(
        and(
          eq(orders.hotelId, hotelId),
          gte(orders.createdAt, dayStart),
          lt(orders.createdAt, dayEnd)
        )
      )
      .orderBy(desc(orders.createdAt)),
  ]);

  const orderIds = dayOrders.map((o) => o.id);
  const itemsByOrder: Record<
    string,
    { orderId: string; quantity: number; unitPrice: string; name: string | null }[]
  > = {};

  if (orderIds.length > 0) {
    const allItems = await db
      .select({
        orderId: orderItems.orderId,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        name: menuItems.name,
      })
      .from(orderItems)
      .leftJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
      .where(inArray(orderItems.orderId, orderIds));

    for (const item of allItems) {
      if (!itemsByOrder[item.orderId]) itemsByOrder[item.orderId] = [];
      itemsByOrder[item.orderId].push(item);
    }
  }

  return NextResponse.json({
    date: dateStr,
    dailySummaries,
    orders: dayOrders.map((o) => ({
      ...o,
      items: itemsByOrder[o.id] || [],
    })),
  });
}
