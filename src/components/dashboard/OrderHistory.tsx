"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatCurrency, cn } from "@/lib/utils";
import {
  Loader2,
  CreditCard,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Search,
  Receipt,
} from "lucide-react";

interface ArchivedOrder {
  id: string;
  status: string;
  paymentStatus: string;
  orderType: string;
  totalAmount: string;
  vatAmount: string;
  serviceCharge: string;
  tipAmount: string;
  discountAmount: string;
  createdAt: string;
  tableId: string;
}

const STATUS_COLORS: Record<string, string> = {
  completed: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  cancelled: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  served: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
};

export default function OrderHistory() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const limit = 20;

  const { data, isLoading } = useQuery<{
    orders: ArchivedOrder[];
    total: number;
  }>({
    queryKey: ["order-history", page],
    queryFn: async () => {
      const res = await fetch(`/api/orders/archive?limit=${limit}&offset=${page * limit}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const totalPages = data ? Math.ceil(data.total / limit) : 0;

  const filteredOrders = data?.orders.filter((o) =>
    o.id.toLowerCase().includes(search.toLowerCase())
  ) || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Order History</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {data?.total || 0} total order{(data?.total || 0) !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search by order ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-card border border-border rounded-[6px] py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-foreground transition-all text-foreground"
        />
      </div>

      {filteredOrders.length === 0 ? (
        <div className="text-center py-16 bg-card border border-border rounded-[6px]">
          <Receipt className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            {search ? "No matching orders" : "No orders yet"}
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-[6px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted">
                <th className="text-left px-4 py-3 font-black uppercase tracking-widest text-[9px] text-muted-foreground">Order</th>
                <th className="text-left px-4 py-3 font-black uppercase tracking-widest text-[9px] text-muted-foreground">Status</th>
                <th className="text-left px-4 py-3 font-black uppercase tracking-widest text-[9px] text-muted-foreground">Payment</th>
                <th className="text-left px-4 py-3 font-black uppercase tracking-widest text-[9px] text-muted-foreground">Type</th>
                <th className="text-right px-4 py-3 font-black uppercase tracking-widest text-[9px] text-muted-foreground">Total</th>
                <th className="text-right px-4 py-3 font-black uppercase tracking-widest text-[9px] text-muted-foreground">Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {order.id.slice(0, 8)}...
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border",
                      STATUS_COLORS[order.status] || "bg-muted text-muted-foreground border-border"
                    )}>
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border",
                      order.paymentStatus === "paid" ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20" :
                      order.paymentStatus === "unpaid" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" :
                      "bg-muted text-muted-foreground border-border"
                    )}>
                      {order.paymentStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      {order.orderType === "digital" ? <CreditCard className="w-3 h-3" /> : <Banknote className="w-3 h-3" />}
                      {order.orderType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-black text-foreground">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            Page {page + 1} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="p-2 bg-card border border-border rounded-[6px] text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next page"
              onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
              disabled={page >= totalPages - 1}
              className="p-2 bg-card border border-border rounded-[6px] text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
