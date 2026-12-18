import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, menuItems, tables } from "@/db/schema";
import { eq, and, gte, lt, inArray, ne, sql, desc } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getAddisDateString, getAddisDayBounds } from "@/lib/order-rules";

const ORDERED_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const hotelId = roleInfo.hotelId;
  const today = getAddisDayBounds(getAddisDateString()).dayStart;
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const startOfWeek = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
  const startOfPrevWeek = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);

  const revenueStatuses = and(
    ne(orders.status, "cancelled"),
    eq(orders.paymentStatus, "paid"),
  );

  // 1. Today's & Yesterday's Summary
  const [earnings] = await db
    .select({
      total: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
      avg: sql<number>`coalesce(avg(cast(${orders.totalAmount} as numeric)), 0)`,
    })
    .from(orders)
    .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, today), revenueStatuses));

  const [yesterdayEarnings] = await db
    .select({
      total: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
      avg: sql<number>`coalesce(avg(cast(${orders.totalAmount} as numeric)), 0)`,
    })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        gte(orders.createdAt, yesterday),
        lt(orders.createdAt, today),
        revenueStatuses,
      ),
    );

  const [tablesServed] = await db
    .select({ count: sql<number>`count(distinct ${orders.tableId})` })
    .from(orders)
    .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, today), revenueStatuses));

  const [yesterdayTables] = await db
    .select({ count: sql<number>`count(distinct ${orders.tableId})` })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        gte(orders.createdAt, yesterday),
        lt(orders.createdAt, today),
        revenueStatuses,
      ),
    );

  // Cancelled today vs yesterday
  const [cancelledToday] = await db
    .select({ count: sql<number>`count(*)` })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        gte(orders.createdAt, today),
        eq(orders.status, "cancelled"),
      ),
    );

  const [cancelledYesterday] = await db
    .select({ count: sql<number>`count(*)` })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        gte(orders.createdAt, yesterday),
        lt(orders.createdAt, today),
        eq(orders.status, "cancelled"),
      ),
    );

  // 2. Weekly Revenue Flow (This week vs previous week, Africa/Addis_Ababa)
  const addisTimestamp = sql`${orders.createdAt} AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Addis_Ababa'`;

  const currentWeekRows = await db
    .select({
      day: sql<string>`to_char(${addisTimestamp}, 'Dy')`,
      total: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(orders)
    .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, startOfWeek), revenueStatuses))
    .groupBy(sql`to_char(${addisTimestamp}, 'Dy')`);

  const prevWeekRows = await db
    .select({
      day: sql<string>`to_char(${addisTimestamp}, 'Dy')`,
      total: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
    })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        gte(orders.createdAt, startOfPrevWeek),
        lt(orders.createdAt, startOfWeek),
        revenueStatuses,
      ),
    )
    .groupBy(sql`to_char(${addisTimestamp}, 'Dy')`);

  const currentMap = new Map(currentWeekRows.map((r) => [r.day.trim(), { total: Number(r.total), count: Number(r.count) }]));
  const prevMap = new Map(prevWeekRows.map((r) => [r.day.trim(), Number(r.total)]));

  const weeklyRevenue = ORDERED_DAYS.map((day) => ({
    day,
    total: currentMap.get(day)?.total || 0,
    prevTotal: prevMap.get(day) || 0,
    orders: currentMap.get(day)?.count || 0,
  }));

  const weeklyTotalRevenue = weeklyRevenue.reduce((sum, d) => sum + d.total, 0);
  const prevWeeklyTotalRevenue = weeklyRevenue.reduce((sum, d) => sum + d.prevTotal, 0);
  const weeklyTotalOrders = weeklyRevenue.reduce((sum, d) => sum + d.orders, 0);

  // 3. Order Funnel (last 7 days by status progression)
  const statusCountsRows = await db
    .select({
      status: orders.status,
      count: sql<number>`count(*)`,
    })
    .from(orders)
    .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, startOfWeek), ne(orders.status, "cancelled")))
    .groupBy(orders.status);

  const statusMap = new Map(statusCountsRows.map((r) => [r.status, Number(r.count)]));
  const servedCount = (statusMap.get("served") || 0) + (statusMap.get("completed") || 0);
  const preparingOrFurther = servedCount + (statusMap.get("preparing") || 0);
  const confirmedOrFurther = preparingOrFurther + (statusMap.get("confirmed") || 0);
  const allPlaced = confirmedOrFurther + (statusMap.get("pending") || 0);

  const orderFunnel = [
    { label: "Placed", count: allPlaced },
    { label: "Confirmed", count: confirmedOrFurther },
    { label: "Preparing", count: preparingOrFurther },
    { label: "Served", count: servedCount },
  ];

  // 4. Table Occupancy (Active vs Total tables)
  const [tableStats] = await db
    .select({
      total: sql<number>`count(*)`,
      occupied: sql<number>`count(*) filter (where ${tables.status} != 'available')`,
    })
    .from(tables)
    .where(eq(tables.hotelId, hotelId));

  // 5. Payment Channels
  const rawPaymentChannels = await db
    .select({
      name: orders.orderType,
      value: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(orders)
    .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, startOfWeek), revenueStatuses))
    .groupBy(orders.orderType);

  const paymentChannels = rawPaymentChannels.map((c) => ({
    name: c.name === "digital" ? "Digital (Chapa)" : "Cash",
    value: Number(c.value),
    count: Number(c.count),
  }));

  // 6. All-time Avg Transaction
  const [avgTransaction] = await db
    .select({
      value: sql<number>`coalesce(avg(cast(${orders.totalAmount} as numeric)), 0)`,
    })
    .from(orders)
    .where(and(eq(orders.hotelId, hotelId), revenueStatuses));

  // 7. Best Sellers (All Time, excluding cancelled orders)
  const bestSellers = await db
    .select({
      id: menuItems.id,
      name: menuItems.name,
      totalQuantity: sql<number>`sum(${orderItems.quantity})`,
      revenue: sql<number>`sum(cast(${orderItems.unitPrice} as numeric) * ${orderItems.quantity})`,
    })
    .from(orderItems)
    .innerJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(eq(menuItems.hotelId, hotelId), ne(orders.status, "cancelled")))
    .groupBy(menuItems.id, menuItems.name)
    .orderBy(desc(sql`sum(${orderItems.quantity})`))
    .limit(5);

  // 8. Today's Top Performer
  const [todayTopPerformer] = await db
    .select({
      name: menuItems.name,
      revenue: sql<number>`sum(cast(${orderItems.unitPrice} as numeric) * ${orderItems.quantity})`,
    })
    .from(orderItems)
    .innerJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(eq(orders.hotelId, hotelId), gte(orders.createdAt, today)))
    .groupBy(menuItems.id, menuItems.name)
    .orderBy(desc(sql`sum(cast(${orderItems.unitPrice} as numeric) * ${orderItems.quantity})`))
    .limit(1);

  // 9. Busiest Hour
  const [busiestHour] = await db
    .select({
      hour: sql<number>`extract(hour from ${orders.createdAt})`,
      count: sql<number>`count(*)`,
    })
    .from(orders)
    .where(eq(orders.hotelId, hotelId))
    .groupBy(sql`extract(hour from ${orders.createdAt})`)
    .orderBy(desc(sql`count(*)`))
    .limit(1);

  const formatHour = (h: number) => {
    if (h === undefined || h === null) return "N/A";
    const period = h >= 12 ? "PM" : "AM";
    const displayHour = h % 12 || 12;
    return `${displayHour} ${period}`;
  };

  return NextResponse.json({
    todayEarnings: Number(earnings?.total || 0),
    yesterdayEarnings: Number(yesterdayEarnings?.total || 0),
    orderCount: Number(earnings?.count || 0),
    yesterdayOrderCount: Number(yesterdayEarnings?.count || 0),
    tablesServed: Number(tablesServed?.count || 0),
    yesterdayTablesServed: Number(yesterdayTables?.count || 0),
    todayAvgTransaction: Math.round(Number(earnings?.avg || 0)),
    yesterdayAvgTransaction: Math.round(Number(yesterdayEarnings?.avg || 0)),
    cancelledToday: Number(cancelledToday?.count || 0),
    cancelledYesterday: Number(cancelledYesterday?.count || 0),
    weeklyRevenue,
    weeklyTotalRevenue,
    prevWeeklyTotalRevenue,
    weeklyTotalOrders,
    orderFunnel,
    tableOccupancy: {
      occupied: Number(tableStats?.occupied || 0),
      total: Number(tableStats?.total || 0),
    },
    paymentChannels:
      paymentChannels.length > 0
        ? paymentChannels
        : [
            { name: "Digital (Chapa)", value: 0, count: 0 },
            { name: "Cash", value: 0, count: 0 },
          ],
    avgTransaction: Math.round(Number(avgTransaction?.value || 0)),
    bestSellers,
    todayTopPerformer: todayTopPerformer || null,
    busiestTime: formatHour(busiestHour?.hour),
  });
}
