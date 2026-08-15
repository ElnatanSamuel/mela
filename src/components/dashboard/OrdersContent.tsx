"use client";

import React, { useEffect } from "react";
import LiveOrderBoard from "@/components/dashboard/LiveOrderBoard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, History } from "lucide-react";
import Link from "next/link";

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

export default function OrdersContent({ hotelId, role }: { hotelId: string; role: string }) {
  const queryClient = useQueryClient();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["live-orders"],
    queryFn: async () => {
      const res = await fetch("/api/orders");
      if (!res.ok) throw new Error("Failed to fetch orders");
      return res.json();
    },
  });

  // Auto-archive orders older than 24h
  const archiveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/orders/archive", { method: "POST" });
      if (!res.ok) return null;
      return res.json();
    },
    onSuccess: (data) => {
      if (data?.archived > 0) {
        queryClient.invalidateQueries({ queryKey: ["live-orders"] });
        queryClient.invalidateQueries({ queryKey: ["badges"] });
      }
    },
  });

  useEffect(() => {
    // Run immediately on mount
    archiveMutation.mutate();

    // Then every 5 minutes
    const interval = setInterval(() => {
      archiveMutation.mutate();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Client-side filter: also hide any orders older than 24h that haven't been archived yet
  const now = Date.now();
  const liveOrders = orders.filter((o: any) => {
    const age = now - new Date(o.created_at).getTime();
    return age < TWENTY_FOUR_HOURS;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-lg font-black text-foreground tracking-tighter uppercase">Live Orders</h2>
          <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1">Last 24 hours — older orders move to history</p>
        </div>
        <Link
          href="/dashboard/orders/history"
          className="flex items-center gap-2 px-4 py-2.5 bg-card border border-border rounded-[6px] text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all"
        >
          <History className="w-3.5 h-3.5" />
          History
        </Link>
      </div>
      <LiveOrderBoard initialOrders={liveOrders} hotelId={hotelId} role={role} />
    </div>
  );
}
