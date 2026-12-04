"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Building2,
  MonitorPlay,
  TrendingUp,
  Grid,
  Activity,
  Globe,
  ShoppingBag,
  Zap,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import { OnboardHotelButton } from "@/components/admin/HotelActions";

interface TopHotel {
  id: string;
  name: string;
  slug: string;
  revenue: string;
  orderCount: number;
}

interface LogEntry {
  id: string;
  action: string;
  time: string;
  hotelName: string | null;
  entityType: string;
}

interface ChartDataPoint {
  day: string;
  revenue: number;
}

interface StatusDataPoint {
  name: string;
  value: number;
  color: string;
}

interface Props {
  hotelCount: number;
  totalRevenue: number;
  activeOrders: number;
  tableCount: number;
  newHotelsThisMonth: number;
  chartData: ChartDataPoint[];
  ordersByStatusData: StatusDataPoint[];
  recentLogs: LogEntry[];
  topHotels: TopHotel[];
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload) return null;
  return (
    <div className="bg-card border border-border rounded-[4px] px-4 py-3 shadow-lg text-xs">
      <p className="text-muted-foreground text-[9px] font-black uppercase tracking-widest mb-1">
        {label}
      </p>
      <p className="text-foreground font-black text-sm">
        {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
}

const BarGradient = () => (
  <defs>
    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="var(--color-foreground)" stopOpacity={1} />
      <stop
        offset="100%"
        stopColor="var(--color-foreground)"
        stopOpacity={0.2}
      />
    </linearGradient>
  </defs>
);

function formatLogTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export default function AdminDashboardClient({
  hotelCount,
  totalRevenue,
  activeOrders,
  tableCount,
  newHotelsThisMonth,
  chartData,
  ordersByStatusData,
  recentLogs,
  topHotels,
}: Props) {
  const stats = [
    {
      label: "Hotels",
      value: hotelCount,
      suffix: `${newHotelsThisMonth} this month`,
      icon: Building2,
      highlight: false,
    },
    {
      label: "Total Revenue",
      value: formatCurrency(totalRevenue),
      icon: TrendingUp,
      highlight: false,
    },
    {
      label: "Active Orders",
      value: activeOrders,
      icon: MonitorPlay,
      highlight: true,
    },
    {
      label: "Tables",
      value: tableCount,
      icon: Grid,
      highlight: false,
    },
  ];

  const hasStatusData = ordersByStatusData.length > 0;
  const totalOrders = ordersByStatusData.reduce((acc, d) => acc + d.value, 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Admin Dashboard
          </h2>
          <p className="text-muted-foreground text-xs mt-0.5">
            Platform overview
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`bg-card border border-border p-5 rounded-xl shadow-xs transition-colors group ${
              stat.highlight ? "ring-1 ring-primary/20" : ""
            }`}
          >
            <div className="flex justify-between items-center mb-3">
              <p className="text-xs font-medium text-muted-foreground">
                {stat.label}
              </p>
              <div
                className={`p-2 rounded-lg transition-colors ${
                  stat.highlight
                    ? "bg-primary/10 text-primary"
                    : "bg-muted text-foreground group-hover:bg-primary/10 group-hover:text-primary"
                }`}
              >
                <stat.icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-foreground tracking-tight">
              {stat.value}
            </p>
            {stat.suffix && (
              <p className="text-xs font-medium text-green-600 mt-1">
                +{stat.suffix}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <OnboardHotelButton />
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 bg-card border border-border text-foreground py-2.5 px-4 rounded-lg text-xs font-medium hover:bg-muted transition-colors"
        >
          <ShoppingBag className="w-4 h-4" />
          View Orders
        </Link>
        <Link
          href="/admin/health"
          className="inline-flex items-center gap-2 bg-card border border-border text-foreground py-2.5 px-4 rounded-lg text-xs font-medium hover:bg-muted transition-colors"
        >
          <Zap className="w-4 h-4" />
          System Health
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-foreground">
              Revenue (Last 7 Days)
            </h3>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </div>
          <div className="h-64">
            {chartData.some((d) => d.revenue > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barCategoryGap="25%">
                  <BarGradient />
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{
                      fontSize: 10,
                      fontWeight: 700,
                      fill: "var(--color-muted-foreground)",
                    }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--color-border)" }}
                  />
                  <YAxis
                    tick={{
                      fontSize: 10,
                      fontWeight: 700,
                      fill: "var(--color-muted-foreground)",
                    }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) =>
                      v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v
                    }
                  />
                  <Tooltip
                    content={<CustomTooltip />}
                    cursor={{ fill: "var(--color-muted)" }}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="url(#barGradient)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center space-y-2">
                <TrendingUp className="w-8 h-8 text-muted" />
                <p className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest">
                  No revenue data yet
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-card rounded-[6px] p-6 shadow-sm dark:shadow-black/10">
          <h3 className="text-[10px] font-black text-foreground uppercase tracking-widest mb-6">
            Orders by Status
          </h3>
          {hasStatusData ? (
            <div className="flex flex-col items-center">
              <div className="w-full h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ordersByStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {ordersByStatusData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) =>
                        active && payload ? (
                          <div className="bg-card border border-border rounded-[4px] px-4 py-3 shadow-lg text-xs">
                            <p className="text-muted-foreground text-[9px] font-black uppercase tracking-widest mb-1">
                              {payload[0].name}
                            </p>
                            <p className="text-foreground font-black text-sm">
                              {payload[0].value}
                            </p>
                          </div>
                        ) : null
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 justify-center">
                {ordersByStatusData.map((item) => (
                  <div key={item.name} className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                      {item.name}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[9px] font-bold text-muted-foreground/60 uppercase tracking-widest mt-4">
                {totalOrders} total orders
              </p>
            </div>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center space-y-2">
              <Activity className="w-8 h-8 text-muted" />
              <p className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest">
                No orders yet
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Activity className="w-4 h-4 text-muted-foreground" />
              Recent Activity
            </h3>
          </div>
          <div className="p-5 space-y-4">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <Link
                  key={log.id}
                  href="/admin/logs"
                  className="flex items-start gap-3.5 group rounded-lg p-1.5 -mx-1.5 hover:bg-muted/50 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 group-hover:border-foreground/30 transition-colors">
                    <Globe className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-foreground font-semibold truncate">
                        {log.hotelName || "System"}
                      </p>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formatLogTime(log.time)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {log.action.replaceAll("_", " ").toLowerCase()} on{" "}
                      <span className="font-medium text-foreground">
                        {log.entityType}
                      </span>
                    </p>
                  </div>
                </Link>
              ))
            ) : (
              <div className="py-10 text-center space-y-2">
                <Activity className="w-7 h-7 text-muted-foreground/40 mx-auto" />
                <p className="text-xs font-medium text-muted-foreground">
                  Waiting for activity...
                </p>
              </div>
            )}
          </div>
          <Link
            href="/admin/logs"
            className="mt-auto px-5 py-3 text-xs font-medium text-muted-foreground hover:text-foreground border-t border-border transition-colors hover:bg-muted/40 text-center"
          >
            Show all logs
          </Link>
        </div>

        <div className="space-y-6">
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center justify-between">
              Top Hotels
              <TrendingUp className="w-4 h-4 text-green-500" />
            </h3>
            <div className="space-y-3">
              {topHotels.length > 0 ? (
                topHotels.map((hotel, idx) => (
                  <Link
                    key={hotel.id}
                    href={`/admin/hotels/${hotel.id}`}
                    className="flex items-center justify-between group rounded-lg p-1.5 -mx-1.5 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate group-hover:underline">
                          {hotel.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {hotel.orderCount} orders
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-foreground">
                        {formatCurrency(hotel.revenue)}
                      </p>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="py-8 text-center space-y-2">
                  <TrendingUp className="w-6 h-6 text-muted-foreground/40 mx-auto" />
                  <p className="text-xs text-muted-foreground">
                    No revenue data yet
                  </p>
                </div>
              )}
            </div>
          </div>

          <Link
            href="/admin/hotels"
            className="flex items-center justify-between bg-card border border-border rounded-xl p-4 shadow-xs group hover:border-foreground/40 transition-colors"
          >
            <span className="text-xs font-semibold text-foreground">
              All Hotels
            </span>
            <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
          </Link>
        </div>
      </div>
    </div>
  );
}
