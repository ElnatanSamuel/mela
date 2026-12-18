"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/utils";
import { Coins, Smartphone, Banknote, Loader2 } from "lucide-react";

interface WaiterTipBreakdown {
  userId: string;
  name: string;
  total: number;
  count: number;
  cashTotal: number;
  digitalTotal: number;
}

interface TipSummaryData {
  todayTotal: number;
  count: number;
  cashTotal: number;
  digitalTotal: number;
  byWaiter?: WaiterTipBreakdown[];
}

export default function TipSummary({ hotelId }: { hotelId: string }) {
  const { data, isLoading } = useQuery<TipSummaryData>({
    queryKey: ["tip-summary", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/tips/summary?hotelId=${hotelId}`);
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="bg-card border border-border rounded-xl p-5 shadow-sm dark:shadow-black/10">
        <div className="flex items-center justify-center h-24">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-sm dark:shadow-black/10 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Coins className="w-4 h-4 text-muted-foreground" />
          <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            Today's Tips
          </h4>
        </div>
        <span className="text-[9px] font-bold text-muted-foreground">
          {data?.count || 0} tips
        </span>
      </div>

      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-black text-foreground tracking-tighter">
          {formatCurrency(data?.todayTotal || 0)}
        </span>
        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
          Total
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-green-50 dark:bg-green-950 rounded-full flex items-center justify-center border border-green-100 dark:border-green-800">
            <Banknote className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <p className="text-[10px] font-black text-foreground">
              {formatCurrency(data?.cashTotal || 0)}
            </p>
            <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">
              Cash
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-50 dark:bg-blue-950 rounded-full flex items-center justify-center border border-blue-100 dark:border-blue-800">
            <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-[10px] font-black text-foreground">
              {formatCurrency(data?.digitalTotal || 0)}
            </p>
            <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">
              Account
            </p>
          </div>
        </div>
      </div>

      {data?.byWaiter && data.byWaiter.length > 0 && (
        <div className="pt-3 border-t border-border space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            By Waiter
          </p>
          <div className="space-y-1.5">
            {data.byWaiter.map((w) => (
              <div
                key={w.userId}
                className="flex items-center justify-between gap-2 text-xs py-1"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-foreground truncate block">
                    {w.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {w.count} {w.count === 1 ? "tip" : "tips"}
                  </span>
                </div>
                <span className="font-mono font-bold text-foreground tabular-nums shrink-0">
                  {formatCurrency(w.total)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
