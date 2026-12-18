"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { formatCurrency, cn } from "@/lib/utils";
import { ArrowUp, ArrowDown, ShoppingBag } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface Stats {
  todayEarnings: number;
  yesterdayEarnings: number;
  orderCount: number;
  yesterdayOrderCount: number;
  tablesServed: number;
  yesterdayTablesServed: number;
  todayAvgTransaction: number;
  yesterdayAvgTransaction: number;
  cancelledToday: number;
  cancelledYesterday: number;
  weeklyRevenue: { day: string; total: number; prevTotal: number; orders: number }[];
  weeklyTotalRevenue: number;
  prevWeeklyTotalRevenue: number;
  weeklyTotalOrders: number;
  orderFunnel: { label: string; count: number }[];
  tableOccupancy: { occupied: number; total: number };
  paymentChannels: { name: string; value: number; count: number }[];
  avgTransaction: number;
  bestSellers: {
    id: string;
    name: string;
    totalQuantity: number;
    revenue: number;
  }[];
  todayTopPerformer: {
    name: string;
    revenue: number;
  } | null;
  busiestTime: string;
}

function calcDelta(current: number, previous: number): number | null {
  if (previous === 0 && current === 0) return 0;
  if (previous === 0) return 100;
  return Math.round(((current - previous) / previous) * 100);
}

function TrendPill({
  delta,
  invert = false,
}: {
  delta: number | null;
  invert?: boolean;
}) {
  if (delta === null) return null;
  const isGood = invert ? delta <= 0 : delta >= 0;
  const sign = delta > 0 ? "+" : "";
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums",
        isGood
          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
          : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
      )}
    >
      {sign}
      {delta}%
    </span>
  );
}

function TrendDot({
  delta,
  invert = false,
}: {
  delta: number | null;
  invert?: boolean;
}) {
  if (delta === null) return null;
  const isUp = delta >= 0;
  const isGood = invert ? !isUp : isUp;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0",
        isGood
          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
          : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
      )}
    >
      {isUp ? <ArrowUp className="w-2.5 h-2.5" /> : <ArrowDown className="w-2.5 h-2.5" />}
    </span>
  );
}

function AreaTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const current = payload.find((p: any) => p.dataKey === "total");
  const prev = payload.find((p: any) => p.dataKey === "prevTotal");
  return (
    <div className="bg-card border border-border rounded-xl shadow-md px-3.5 py-2.5 text-xs">
      <p className="text-[11px] font-medium text-muted-foreground mb-1">{label}</p>
      <p className="font-semibold text-foreground tabular-nums">
        {formatCurrency(current?.value || 0)}
      </p>
      {prev && (
        <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
          Prev week: {formatCurrency(prev.value || 0)}
        </p>
      )}
    </div>
  );
}

export default function OverviewStats() {
  const { data: stats, isLoading } = useQuery<Stats>({
    queryKey: ["dashboard-stats"],
    queryFn: () => fetchJson("/api/dashboard/stats"),
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 bg-card animate-pulse rounded-xl shadow-xs border border-border" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-80 bg-card animate-pulse rounded-xl shadow-xs border border-border" />
          <div className="h-80 bg-card animate-pulse rounded-xl shadow-xs border border-border" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-60 bg-card animate-pulse rounded-xl shadow-xs border border-border" />
          ))}
        </div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: "Today's Sales",
      value: formatCurrency(stats?.todayEarnings || 0),
      delta: calcDelta(stats?.todayEarnings || 0, stats?.yesterdayEarnings || 0),
      invert: false,
    },
    {
      label: "Orders Taken",
      value: (stats?.orderCount || 0).toLocaleString(),
      delta: calcDelta(stats?.orderCount || 0, stats?.yesterdayOrderCount || 0),
      invert: false,
    },
    {
      label: "Avg. Order Value",
      value: formatCurrency(stats?.todayAvgTransaction || stats?.avgTransaction || 0),
      delta: calcDelta(
        stats?.todayAvgTransaction || 0,
        stats?.yesterdayAvgTransaction || 0,
      ),
      invert: false,
    },
    {
      label: "Tables Served",
      value: (stats?.tablesServed || 0).toLocaleString(),
      delta: calcDelta(stats?.tablesServed || 0, stats?.yesterdayTablesServed || 0),
      invert: false,
    },
    {
      label: "Cancelled",
      value: (stats?.cancelledToday || 0).toLocaleString(),
      delta: calcDelta(stats?.cancelledToday || 0, stats?.cancelledYesterday || 0),
      invert: true,
    },
  ];

  const weeklyDelta = calcDelta(
    stats?.weeklyTotalRevenue || 0,
    stats?.prevWeeklyTotalRevenue || 0,
  );

  // Order funnel bars (24 vertical pill bars grouped into 4 stages)
  const funnelStages = stats?.orderFunnel || [
    { label: "Placed", count: 0 },
    { label: "Preparing", count: 0 },
    { label: "Ready", count: 0 },
    { label: "Served", count: 0 },
  ];
  const maxFunnel = Math.max(funnelStages[0]?.count || 0, 1);
  const completionRate =
    funnelStages[0]?.count > 0
      ? Math.round(((funnelStages[3]?.count || 0) / funnelStages[0].count) * 100)
      : 0;

  // Semi-circular gauge math (220 deg arc)
  const occupied = stats?.tableOccupancy?.occupied || 0;
  const totalTables = stats?.tableOccupancy?.total || 0;
  const occupancyRatio = totalTables > 0 ? Math.min(occupied / totalTables, 1) : 0;
  const radius = 64;
  const arcAngle = 220;
  const circumference = 2 * Math.PI * radius;
  const arcLength = (arcAngle / 360) * circumference;
  const filledLength = arcLength * occupancyRatio;

  // Payment mix segments
  const channels = stats?.paymentChannels || [];
  const totalChannelVal = channels.reduce((s, c) => s + Number(c.value || 0), 0);
  const segmentColors = ["#f59e0b", "#22c55e", "#06b6d4", "#6366f1"];

  return (
    <div className="space-y-4">
      {/* Row 1: 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card) => {
          const deltaVal = card.delta ?? 0;
          const absDelta = Math.abs(deltaVal);
          const subtitle =
            deltaVal === 0
              ? "Same as yesterday"
              : `${deltaVal > 0 ? "Up" : "Down"} ${absDelta}% vs yesterday`;
          return (
            <div
              key={card.label}
              className="bg-card border border-border rounded-xl shadow-xs p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </span>
                <TrendPill delta={card.delta} invert={card.invert} />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl font-semibold text-foreground tracking-tight tabular-nums">
                  {card.value}
                </span>
                <TrendDot delta={card.delta} invert={card.invert} />
              </div>
              <p className="text-[11px] text-muted-foreground">{subtitle}</p>
            </div>
          );
        })}
      </div>

      {/* Row 2: Sales Area Chart (2/3) + Order Flow Pill Bars (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Smooth Area Chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-xs p-5">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Sales &amp; Weekly Trend
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {weeklyDelta !== null && weeklyDelta >= 0
                  ? `Sales up ${weeklyDelta}% compared to last week`
                  : `Sales down ${Math.abs(weeklyDelta || 0)}% compared to last week`}
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>This week</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold text-foreground tabular-nums">
                    {formatCurrency(stats?.weeklyTotalRevenue || 0)}
                  </span>
                  <TrendPill delta={weeklyDelta} />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                  <span>Orders</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold text-foreground tabular-nums">
                    {(stats?.weeklyTotalOrders || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats?.weeklyRevenue || []}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
                  }
                />
                <Tooltip content={<AreaTooltip />} />
                <Area
                  type="monotone"
                  dataKey="prevTotal"
                  stroke="#d1d5db"
                  strokeWidth={1.75}
                  fill="transparent"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#22c55e"
                  strokeWidth={2.25}
                  fill="url(#salesGradient)"
                  activeDot={{
                    r: 5,
                    fill: "#22c55e",
                    stroke: "#ffffff",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Flow Vertical Pill Bars */}
        <div className="bg-card border border-border rounded-xl shadow-xs p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Order Flow</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Orders from placed to served
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-muted-foreground">Completion rate</p>
              <div className="flex items-center justify-end gap-1.5 mt-0.5">
                <span className="text-lg font-semibold text-foreground tabular-nums">
                  {completionRate}%
                </span>
                <TrendPill delta={completionRate} />
              </div>
            </div>
          </div>

          {/* 4 stages x 6 thin vertical pill bars */}
          <div className="grid grid-cols-4 gap-2 items-end h-44 pt-4">
            {funnelStages.map((stage) => {
              const pct =
                maxFunnel > 0 ? Math.round((stage.count / maxFunnel) * 100) : 0;
              const barHeight = Math.max(pct, 12);
              return (
                <div key={stage.label} className="flex flex-col items-start h-full justify-end">
                  <span className="text-[11px] font-medium text-foreground tabular-nums mb-1.5">
                    {pct}%
                  </span>
                  <div className="w-full flex items-end gap-1 h-28">
                    {[0, 1, 2, 3, 4].map((barIdx) => (
                      <div
                        key={barIdx}
                        className={cn(
                          "flex-1 rounded-full transition-all",
                          barIdx === 0
                            ? "bg-emerald-500"
                            : "bg-muted-foreground/15",
                        )}
                        style={{ height: `${barHeight}%` }}
                      />
                    ))}
                  </div>
                  <div className="mt-2.5">
                    <p className="text-[11px] text-muted-foreground">{stage.label}</p>
                    <p className="text-xs font-semibold text-foreground tabular-nums">
                      {stage.count.toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Gauge (1/3) + Payment Mix (1/3) + Top Items Table (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Semi-circular Table Occupancy Gauge */}
        <div className="bg-card border border-border rounded-xl shadow-xs p-5 flex flex-col justify-between">
          <h3 className="text-sm font-semibold text-foreground">Tables</h3>
          <div className="relative flex items-center justify-center my-2">
            <svg width="176" height="128" viewBox="0 0 176 128">
              <g transform="translate(88, 86) rotate(160)">
                <circle
                  r={radius}
                  cx="0"
                  cy="0"
                  fill="none"
                  stroke="var(--color-muted)"
                  strokeWidth="10"
                  strokeDasharray={`${arcLength} ${circumference}`}
                  strokeLinecap="round"
                />
                <circle
                  r={radius}
                  cx="0"
                  cy="0"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="10"
                  strokeDasharray={`${filledLength} ${circumference}`}
                  strokeLinecap="round"
                />
              </g>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pt-5">
              <span className="text-2xl font-semibold text-foreground tabular-nums">
                {occupied}
              </span>
              <span className="text-[11px] text-muted-foreground">Active Tables</span>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t border-border/60">
            <span className="text-muted-foreground">Total Tables</span>
            <span className="font-semibold text-foreground tabular-nums">
              {totalTables}
            </span>
          </div>
        </div>

        {/* Payment & Order Mix Horizontal Segmented Bar */}
        <div className="bg-card border border-border rounded-xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-4">
              Payment Channels
            </h3>
            <div className="grid grid-cols-4 gap-2 mb-5">
              <div>
                <p className="text-[11px] text-muted-foreground">Weekly</p>
                <p className="text-sm font-semibold text-foreground tabular-nums mt-0.5">
                  {formatCurrency(totalChannelVal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Avg Ticket</p>
                <p className="text-sm font-semibold text-foreground tabular-nums mt-0.5">
                  {formatCurrency(stats?.avgTransaction || 0)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Busiest</p>
                <p className="text-sm font-semibold text-foreground tabular-nums mt-0.5">
                  {stats?.busiestTime || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Orders</p>
                <p className="text-sm font-semibold text-foreground tabular-nums mt-0.5">
                  {(stats?.weeklyTotalOrders || 0).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Segmented Bar */}
            <div className="flex items-center gap-1 h-2 w-full rounded-full overflow-hidden bg-muted mb-5">
              {totalChannelVal > 0 ? (
                channels.map((ch, idx) => {
                  const widthPct = Math.max(
                    (Number(ch.value) / totalChannelVal) * 100,
                    4,
                  );
                  return (
                    <div
                      key={ch.name}
                      className="h-full rounded-full"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: segmentColors[idx % segmentColors.length],
                      }}
                    />
                  );
                })
              ) : (
                <div className="h-full w-full bg-muted-foreground/20 rounded-full" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
            {channels.map((ch, idx) => (
              <div key={ch.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: segmentColors[idx % segmentColors.length],
                    }}
                  />
                  <span className="text-muted-foreground truncate">{ch.name}</span>
                </div>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCurrency(ch.value)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Menu Items Compact Table */}
        <div className="bg-card border border-border rounded-xl shadow-xs p-5">
          <h3 className="text-sm font-semibold text-foreground mb-3">
            Top Menu Items
          </h3>
          {stats?.bestSellers && stats.bestSellers.length > 0 ? (
            <div className="w-full text-xs">
              <div className="grid grid-cols-12 text-[11px] text-muted-foreground pb-2 border-b border-border/60">
                <span className="col-span-6">Item</span>
                <span className="col-span-2 text-right">Sold</span>
                <span className="col-span-4 text-right">Revenue</span>
              </div>
              <div className="divide-y divide-border/50">
                {stats.bestSellers.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 items-center py-2.5"
                  >
                    <span className="col-span-6 font-medium text-foreground truncate pr-2">
                      {item.name}
                    </span>
                    <div className="col-span-2 flex items-center justify-end gap-1 tabular-nums text-muted-foreground">
                      <span>{item.totalQuantity}</span>
                      <span className="w-3.5 h-3.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 inline-flex items-center justify-center">
                        <ArrowUp className="w-2 h-2" />
                      </span>
                    </div>
                    <span className="col-span-4 text-right font-semibold text-foreground tabular-nums">
                      {formatCurrency(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-40 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl">
              <ShoppingBag className="w-5 h-5 text-muted-foreground/40 mb-1.5" />
              <p className="text-xs text-muted-foreground">No menu sales yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
