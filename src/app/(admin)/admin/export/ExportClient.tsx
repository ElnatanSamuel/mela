"use client";

import React, { useState } from "react";
import {
  Download,
  Calendar,
  Building2,
  ShoppingBag,
  TrendingUp,
  ShieldCheck,
  FileSpreadsheet,
} from "lucide-react";

interface ExportClientProps {
  isPlatformAdmin: boolean;
  allHotels: { id: string; name: string }[];
  defaultHotelId: string;
}

const EXPORT_TYPES = [
  {
    id: "orders",
    label: "Orders",
    description: "Order items, totals, tables, and statuses",
    icon: ShoppingBag,
  },
  {
    id: "revenue",
    label: "Revenue",
    description: "Paid orders and daily revenue breakdown",
    icon: TrendingUp,
  },
  {
    id: "audit",
    label: "Audit Logs",
    description: "Admin and staff activity history",
    icon: ShieldCheck,
  },
] as const;

function toDateInput(date: Date) {
  return date.toISOString().split("T")[0];
}

export default function ExportClient({
  isPlatformAdmin,
  allHotels,
  defaultHotelId,
}: ExportClientProps) {
  const [type, setType] = useState<string>("orders");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [hotelId, setHotelId] = useState(defaultHotelId);

  const applyPreset = (days: number | "month" | "all") => {
    if (days === "all") {
      setFrom("");
      setTo("");
      return;
    }
    const now = new Date();
    setTo(toDateInput(now));
    if (days === "month") {
      setFrom(toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)));
      return;
    }
    const start = new Date(now);
    start.setDate(start.getDate() - days);
    setFrom(toDateInput(start));
  };

  const handleExport = () => {
    const params = new URLSearchParams();
    params.set("type", type);
    if (hotelId) params.set("hotelId", hotelId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    window.location.href = `/api/export?${params.toString()}`;
  };

  const selectedType = EXPORT_TYPES.find((t) => t.id === type) || EXPORT_TYPES[0];
  const selectedHotelName =
    allHotels.find((h) => h.id === hotelId)?.name || "All Hotels";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Export Data
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Download CSV reports for orders, revenue, and audit logs
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-card border border-border rounded-xl p-6 shadow-xs space-y-6">
          <div className="space-y-3">
            <label className="text-xs font-semibold text-foreground flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-muted-foreground" />
              Report Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {EXPORT_TYPES.map((item) => {
                const Icon = item.icon;
                const active = type === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setType(item.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : "border-border bg-background hover:border-muted-foreground/40"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <p className="text-sm font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {isPlatformAdmin && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-2">
                <Building2 className="w-4 h-4 text-muted-foreground" />
                Hotel
              </label>
              <select
                value={hotelId}
                onChange={(e) => setHotelId(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-medium focus:outline-none focus:border-primary bg-background text-foreground"
              >
                <option value="">All Hotels</option>
                {allHotels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                Date Range
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Today", value: 0 as const },
                  { label: "7 days", value: 7 as const },
                  { label: "30 days", value: 30 as const },
                  { label: "This month", value: "month" as const },
                  { label: "All time", value: "all" as const },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.value)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  From
                </span>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  To
                </span>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleExport}
              className="w-full sm:w-auto px-6 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-card border border-border rounded-xl p-6 shadow-xs space-y-5 h-fit">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Export Summary
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Review your file settings before downloading
            </p>
          </div>

          <div className="divide-y divide-border text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-xs text-muted-foreground">Report</span>
              <span className="font-medium text-foreground">
                {selectedType.label}
              </span>
            </div>
            {isPlatformAdmin && (
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-xs text-muted-foreground">Hotel</span>
                <span className="font-medium text-foreground truncate">
                  {selectedHotelName}
                </span>
              </div>
            )}
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-xs text-muted-foreground">Date Range</span>
              <span className="font-medium text-foreground">
                {from || to ? `${from || "Start"} → ${to || "Today"}` : "All time"}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-xs text-muted-foreground">Format</span>
              <span className="font-medium text-foreground">CSV (UTF-8)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
