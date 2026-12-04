import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { orders, hotels } from "@/db/schema";
import { desc, eq, gte, count, sql } from "drizzle-orm";
import {
  ShoppingBag,
  Building2,
  TrendingUp,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { OrdersTable } from "@/components/admin/OrdersTable";

export default async function OrderPulsePage() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [recentOrders, [todayStats]] = await Promise.all([
    db
      .select({
        id: orders.id,
        total: orders.totalAmount,
        status: orders.status,
        createdAt: orders.createdAt,
        hotelName: hotels.name,
        hotelSlug: hotels.slug,
        hotelLocation: hotels.location,
      })
      .from(orders)
      .innerJoin(hotels, eq(orders.hotelId, hotels.id))
      .orderBy(desc(orders.createdAt))
      // shortcut: caps admin order search/pagination at latest 500 orders; switch to server-side pagination when order volume grows
      .limit(500),
    db
      .select({
        orderCount: count(),
        dailyTotal: sql<number>`COALESCE(SUM(${orders.totalAmount}), 0)`,
        hotelCount: sql<number>`COUNT(DISTINCT ${orders.hotelId})`,
      })
      .from(orders)
      .where(gte(orders.createdAt, today)),
  ]);

  const stats = [
    {
      label: "Today's Orders",
      value: Number(todayStats?.orderCount ?? 0),
      icon: ShoppingBag,
    },
    {
      label: "Daily Volume",
      value: formatCurrency(String(todayStats?.dailyTotal ?? 0)),
      icon: TrendingUp,
    },
    {
      label: "Hotels Today",
      value: Number(todayStats?.hotelCount ?? 0),
      icon: Building2,
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Orders
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Recent orders across all hotels
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-card border border-border rounded-xl p-5 shadow-xs"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground">
                {stat.label}
              </p>
              <div className="p-2 bg-muted rounded-lg">
                <stat.icon className="w-4 h-4 text-foreground" />
              </div>
            </div>
            <p className="text-2xl font-bold text-foreground tracking-tight">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <OrdersTable
        orders={recentOrders.map((o) => ({
          ...o,
          createdAt: (o.createdAt instanceof Date ? o.createdAt : new Date(o.createdAt)).toISOString(),
        }))}
      />
    </div>
  );
}
