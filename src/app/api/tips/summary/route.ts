import { NextResponse } from "next/server";
import { db } from "@/db";
import { tips, orders, tableAssignments, hotelUsers } from "@/db/schema";
import { eq, and, gte, ne, sql } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { getAddisDateString, getAddisDayBounds } from "@/lib/order-rules";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const hotelIdParam = searchParams.get("hotelId");
  const waiterIdParam = searchParams.get("waiterId");

  let hotelId: string | null = null;
  let currentUserId: string | null = null;
  let isManager = false;

  const kitchenSession = await getKitchenSession(req);
  if (kitchenSession?.hotelId) {
    hotelId = kitchenSession.hotelId;
    currentUserId = kitchenSession.userId || null;
    isManager = kitchenSession.role === "owner" || kitchenSession.role === "manager";
  }

  if (!hotelId) {
    const roleInfo = await getUserRole();
    if (!roleInfo) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    hotelId =
      roleInfo.role === "platform_admin" && hotelIdParam
        ? hotelIdParam
        : roleInfo.hotelId;
    currentUserId = roleInfo.userId;
    isManager =
      roleInfo.role === "owner" ||
      roleInfo.role === "manager" ||
      roleInfo.role === "platform_admin";
  }

  if (!hotelId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const today = getAddisDayBounds(getAddisDateString()).dayStart;

  const [summary] = await db
    .select({
      todayTotal: sql<number>`coalesce(sum(cast(${tips.amount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
      cashTotal: sql<number>`coalesce(sum(case when ${tips.method} = 'cash' then cast(${tips.amount} as numeric) else 0 end), 0)`,
      digitalTotal: sql<number>`coalesce(sum(case when ${tips.method} = 'digital' then cast(${tips.amount} as numeric) else 0 end), 0)`,
    })
    .from(tips)
    .innerJoin(orders, eq(tips.orderId, orders.id))
    .where(
      and(
        eq(tips.hotelId, hotelId),
        ne(orders.status, "cancelled"),
        gte(tips.createdAt, today),
      ),
    );

  const byWaiterRows = await db
    .select({
      userId: tableAssignments.userId,
      name: hotelUsers.name,
      total: sql<number>`coalesce(sum(cast(${tips.amount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
      cashTotal: sql<number>`coalesce(sum(case when ${tips.method} = 'cash' then cast(${tips.amount} as numeric) else 0 end), 0)`,
      digitalTotal: sql<number>`coalesce(sum(case when ${tips.method} = 'digital' then cast(${tips.amount} as numeric) else 0 end), 0)`,
    })
    .from(tips)
    .innerJoin(orders, eq(tips.orderId, orders.id))
    .innerJoin(
      tableAssignments,
      and(
        eq(tableAssignments.hotelId, orders.hotelId),
        eq(tableAssignments.tableId, orders.tableId),
      ),
    )
    .leftJoin(
      hotelUsers,
      and(
        eq(hotelUsers.hotelId, tableAssignments.hotelId),
        eq(hotelUsers.userId, tableAssignments.userId),
      ),
    )
    .where(
      and(
        eq(tips.hotelId, hotelId),
        ne(orders.status, "cancelled"),
        gte(tips.createdAt, today),
      ),
    )
    .groupBy(tableAssignments.userId, hotelUsers.name);

  const byWaiter = byWaiterRows
    .map((w) => ({
      userId: w.userId,
      name: w.name || "Waiter",
      total: Number(w.total || 0),
      count: Number(w.count || 0),
      cashTotal: Number(w.cashTotal || 0),
      digitalTotal: Number(w.digitalTotal || 0),
    }))
    .sort((a, b) => b.total - a.total);

  const targetWaiterId =
    isManager && waiterIdParam ? waiterIdParam : currentUserId;
  const myTips = targetWaiterId
    ? byWaiter.find((w) => w.userId === targetWaiterId) || {
        userId: targetWaiterId,
        name: "You",
        total: 0,
        count: 0,
        cashTotal: 0,
        digitalTotal: 0,
      }
    : null;

  const [salesSummary] = await db
    .select({
      todaySalesTotal: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
    })
    .from(orders)
    .where(
      and(
        eq(orders.hotelId, hotelId),
        ne(orders.status, "cancelled"),
        gte(orders.createdAt, today),
      ),
    );

  let mySalesTotal = Number(salesSummary?.todaySalesTotal || 0);
  if (targetWaiterId && !isManager) {
    const [waiterSales] = await db
      .select({
        total: sql<number>`coalesce(sum(cast(${orders.totalAmount} as numeric)), 0)`,
      })
      .from(orders)
      .innerJoin(
        tableAssignments,
        and(
          eq(tableAssignments.hotelId, orders.hotelId),
          eq(tableAssignments.tableId, orders.tableId),
        ),
      )
      .where(
        and(
          eq(orders.hotelId, hotelId),
          eq(tableAssignments.userId, targetWaiterId),
          ne(orders.status, "cancelled"),
          gte(orders.createdAt, today),
        ),
      );
    mySalesTotal = Number(waiterSales?.total || 0);
  }

  return NextResponse.json({
    todayTotal: Number(summary?.todayTotal || 0),
    count: Number(summary?.count || 0),
    cashTotal: Number(summary?.cashTotal || 0),
    digitalTotal: Number(summary?.digitalTotal || 0),
    byWaiter,
    myTips,
    todaySalesTotal: Number(salesSummary?.todaySalesTotal || 0),
    mySalesTotal,
  });
}
