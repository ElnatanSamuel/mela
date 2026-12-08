"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import { getAddisDateString } from "@/lib/order-rules";
import { useToastStore } from "@/lib/toast-store";
import {
  AdminPill,
  AdminTableCard,
  AdminTableToolbar,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";
import {
  Loader2,
  History,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Banknote,
  CreditCard,
  Calendar,
  X,
  ExternalLink,
  RotateCcw,
} from "lucide-react";

interface DailyOrderItem {
  orderId: string;
  quantity: number;
  unitPrice: string;
  name: string | null;
}

interface DailyOrder {
  id: string;
  status: "pending" | "confirmed" | "preparing" | "served" | "completed" | "cancelled";
  paymentStatus: string;
  orderType: string;
  totalAmount: string;
  vatAmount: string;
  serviceCharge: string;
  tipAmount: string;
  discountAmount: string;
  createdAt: string;
  customerPhone: string | null;
  paymentProofUrl: string | null;
  ocrAmount: string | null;
  ocrStatus: "matched" | "mismatch" | "unreadable" | null;
  tableId: string;
  tableNumber: string | null;
  transactionId: string | null;
  items: DailyOrderItem[];
}

interface DailySummary {
  date: string;
  orderCount: number;
  totalIncome: string;
  paidIncome: string;
  cashIncome: string;
  digitalIncome: string;
}

interface DailyResponse {
  date: string;
  dailySummaries: DailySummary[];
  orders: DailyOrder[];
}

function formatDayLabel(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return "Today";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  if (todayUtc - dt.getTime() === 86_400_000) {
    return "Yesterday";
  }
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

const STATUS_VARIANT: Record<string, "green" | "amber" | "red" | "blue" | "neutral"> = {
  pending: "amber",
  confirmed: "blue",
  preparing: "blue",
  served: "green",
  completed: "green",
  cancelled: "red",
};

export default function OrdersContent({ hotelId }: { hotelId: string; role: string }) {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const todayStr = useMemo(() => getAddisDateString(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paid" | "unpaid">("all");
  const [receiptOrder, setReceiptOrder] = useState<DailyOrder | null>(null);
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");

  const { data, isLoading } = useQuery<DailyResponse>({
    queryKey: ["daily-orders", selectedDate],
    queryFn: async () => {
      const res = await fetch(`/api/orders/daily?date=${selectedDate}`);
      if (!res.ok) throw new Error("Failed to fetch daily orders");
      return res.json();
    },
    refetchInterval: selectedDate === todayStr ? 10000 : false,
  });

  // Live updates when viewing today
  useEffect(() => {
    if (selectedDate !== todayStr || !hotelId) return;
    const channel = supabase
      .channel(`manager-orders-${hotelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `hotel_id=eq.${hotelId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["daily-orders", todayStr] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId, selectedDate, todayStr, queryClient]);

  const updateOrderMutation = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update order");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["daily-orders", selectedDate] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-badges"] });
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const refundMutation = useMutation({
    mutationFn: async ({
      transactionId,
      reason,
    }: {
      transactionId: string;
      reason: string;
    }) => {
      const res = await fetch(`/api/transactions/${transactionId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to refund transaction");
      }
      return res.json();
    },
    onSuccess: () => {
      setRefundOrderId(null);
      setRefundReason("");
      queryClient.invalidateQueries({ queryKey: ["daily-orders", selectedDate] });
      addToast("Refund processed", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const summaries = useMemo(() => {
    const list = data?.dailySummaries || [];
    if (!list.some((s) => s.date === todayStr)) {
      return [
        {
          date: todayStr,
          orderCount: 0,
          totalIncome: "0",
          paidIncome: "0",
          cashIncome: "0",
          digitalIncome: "0",
        },
        ...list,
      ];
    }
    return list;
  }, [data?.dailySummaries, todayStr]);

  const orders = data?.orders || [];

  const dayStats = useMemo(() => {
    let paidIncome = 0;
    let totalIncome = 0;
    let cashIncome = 0;
    let digitalIncome = 0;
    let activeCount = 0;
    let nonCancelledCount = 0;

    for (const o of orders) {
      if (o.status === "cancelled") continue;
      nonCancelledCount += 1;
      const amt = parseFloat(o.totalAmount || "0");
      totalIncome += amt;
      if (o.paymentStatus === "paid") {
        paidIncome += amt;
        if (o.orderType === "cash") cashIncome += amt;
        else digitalIncome += amt;
      }
      if (o.status !== "completed" && o.status !== "served") {
        activeCount += 1;
      }
    }

    return {
      paidIncome,
      totalIncome,
      unpaidIncome: Math.max(0, totalIncome - paidIncome),
      cashIncome,
      digitalIncome,
      activeCount,
      nonCancelledCount,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === "active" && (o.status === "completed" || o.status === "cancelled" || o.status === "served")) {
        return false;
      }
      if (statusFilter === "paid" && o.paymentStatus !== "paid") return false;
      if (statusFilter === "unpaid" && (o.paymentStatus === "paid" || o.status === "cancelled")) return false;
      if (!q) return true;

      const tableMatch = (o.tableNumber || "").toLowerCase().includes(q);
      const idMatch = o.id.toLowerCase().includes(q);
      const phoneMatch = (o.customerPhone || "").toLowerCase().includes(q);
      const itemMatch = o.items.some((i) => (i.name || "").toLowerCase().includes(q));
      return tableMatch || idMatch || phoneMatch || itemMatch;
    });
  }, [orders, search, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Daily Orders</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Orders, attached receipts, and daily income breakdown
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              max={todayStr}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              aria-label="Select date"
              className="bg-card border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:border-foreground"
            />
          </div>
          <Link
            href="/dashboard/orders/history"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-card border border-border rounded-lg text-xs font-medium text-foreground hover:bg-muted transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            All History
          </Link>
        </div>
      </div>

      {/* Daily Income Selector Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {summaries.map((day) => {
          const isSelected = day.date === selectedDate;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => setSelectedDate(day.date)}
              className={cn(
                "shrink-0 text-left px-3.5 py-2.5 rounded-lg border transition-colors min-w-[140px]",
                isSelected
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-foreground border-border hover:bg-muted/60"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  {formatDayLabel(day.date, todayStr)}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-mono",
                    isSelected ? "text-background/75" : "text-muted-foreground"
                  )}
                >
                  {day.orderCount} {day.orderCount === 1 ? "order" : "orders"}
                </span>
              </div>
              <p className="text-sm font-bold font-mono mt-1 tabular-nums">
                {formatCurrency(parseFloat(day.paidIncome || "0"))}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Day Income Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Paid Income
          </p>
          <p className="text-lg font-bold font-mono text-green-600 dark:text-green-400 mt-1 tabular-nums">
            {formatCurrency(dayStats.paidIncome)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {formatDayLabel(selectedDate, todayStr)} ({selectedDate})
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Total Billed
          </p>
          <p className="text-lg font-bold font-mono text-foreground mt-1 tabular-nums">
            {formatCurrency(dayStats.totalIncome)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Unpaid: {formatCurrency(dayStats.unpaidIncome)}
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Orders
          </p>
          <p className="text-lg font-bold font-mono text-foreground mt-1 tabular-nums">
            {dayStats.nonCancelledCount}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {dayStats.activeCount} active in kitchen
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Cash / Digital (Paid)
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-sm font-bold font-mono text-foreground tabular-nums">
              {formatCurrency(dayStats.cashIncome)}
            </span>
            <span className="text-xs text-muted-foreground">/</span>
            <span className="text-sm font-bold font-mono text-blue-600 dark:text-blue-400 tabular-nums">
              {formatCurrency(dayStats.digitalIncome)}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Cash vs Digital split
          </p>
        </div>
      </div>

      {/* Orders Table */}
      <AdminTableCard>
        <AdminTableToolbar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search table #, item, phone, or order ID..."
          filters={
            <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border">
              {(["all", "active", "paid", "unpaid"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={cn(
                    "px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors",
                    statusFilter === f
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          }
          rightText={`${filteredOrders.length} order${filteredOrders.length === 1 ? "" : "s"}`}
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className={TABLE_HEAD_ROW}>
                  <AdminTh>Time</AdminTh>
                  <AdminTh>Table</AdminTh>
                  <AdminTh>Items</AdminTh>
                  <AdminTh>Type</AdminTh>
                  <AdminTh>Status</AdminTh>
                  <AdminTh>Payment</AdminTh>
                  <AdminTh>Receipt</AdminTh>
                  <AdminTh align="right">Total</AdminTh>
                  <AdminTh align="right">Actions</AdminTh>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-14 text-center">
                      <Receipt className="w-7 h-7 text-muted-foreground/40 mx-auto mb-2" />
                      <p className="text-xs font-medium text-muted-foreground">
                        {search || statusFilter !== "all"
                          ? "No matching orders for this filter"
                          : `No orders recorded on ${selectedDate}`}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const isPaid = order.paymentStatus === "paid";
                    return (
                      <tr key={order.id} className={TABLE_TR}>
                        <td className={`${TABLE_TD} font-mono text-xs text-muted-foreground whitespace-nowrap`}>
                          {new Date(order.createdAt).toLocaleTimeString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>

                        <td className={`${TABLE_TD} font-bold text-foreground whitespace-nowrap`}>
                          #{order.tableNumber || "?"}
                        </td>

                        <td className={`${TABLE_TD} max-w-[240px]`}>
                          {order.items.length > 0 ? (
                            <div className="space-y-0.5">
                              {order.items.map((item, idx) => (
                                <div key={idx} className="text-xs truncate">
                                  <span className="font-bold text-foreground tabular-nums">
                                    {item.quantity}x
                                  </span>{" "}
                                  <span className="text-muted-foreground">
                                    {item.name || "Item"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                          {order.customerPhone && (
                            <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                              {order.customerPhone}
                            </p>
                          )}
                        </td>

                        <td className={TABLE_TD}>
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground capitalize">
                            {order.orderType === "cash" ? (
                              <Banknote className="w-3.5 h-3.5" />
                            ) : (
                              <CreditCard className="w-3.5 h-3.5" />
                            )}
                            {order.orderType}
                          </span>
                        </td>

                        <td className={TABLE_TD}>
                          <AdminPill variant={STATUS_VARIANT[order.status] || "neutral"}>
                            <span className="capitalize">{order.status}</span>
                          </AdminPill>
                        </td>

                        <td className={TABLE_TD}>
                          <AdminPill variant={isPaid ? "green" : "neutral"}>
                            {isPaid ? "Paid" : "Unpaid"}
                          </AdminPill>
                        </td>

                        <td className={TABLE_TD}>
                          {order.paymentProofUrl ? (
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(order)}
                              className="inline-flex items-center gap-2 group text-left"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={order.paymentProofUrl}
                                alt="Receipt"
                                className="w-8 h-8 rounded object-cover border border-border group-hover:border-foreground transition-colors"
                              />
                              <span
                                className={cn(
                                  "text-[11px] font-medium inline-flex items-center gap-1",
                                  order.ocrStatus === "matched" && "text-green-600 dark:text-green-400",
                                  order.ocrStatus === "mismatch" && "text-red-600 dark:text-red-400",
                                  (!order.ocrStatus || order.ocrStatus === "unreadable") &&
                                    "text-amber-600 dark:text-amber-400"
                                )}
                              >
                                {order.ocrStatus === "matched" ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : (
                                  <AlertTriangle className="w-3 h-3" />
                                )}
                                {order.ocrStatus === "matched"
                                  ? `${order.ocrAmount} ETB`
                                  : order.ocrStatus === "mismatch"
                                  ? `Mismatch`
                                  : "View"}
                              </span>
                            </button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>

                        <td className={`${TABLE_TD} text-right font-mono font-bold text-foreground whitespace-nowrap tabular-nums`}>
                          {formatCurrency(parseFloat(order.totalAmount || "0"))}
                        </td>

                        <td className={`${TABLE_TD} text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1.5">
                            {(order.status === "pending" || order.status === "confirmed") && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderMutation.mutate({
                                    id: order.id,
                                    payload: { status: "preparing" },
                                  })
                                }
                                disabled={updateOrderMutation.isPending}
                                className="px-2.5 py-1 rounded bg-orange-500 text-white text-[11px] font-bold hover:bg-orange-600 disabled:opacity-50 inline-flex items-center gap-1"
                              >
                                {updateOrderMutation.isPending && updateOrderMutation.variables?.id === order.id && updateOrderMutation.variables?.payload?.status === "preparing" && (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                )}
                                Start
                              </button>
                            )}
                            {order.status === "preparing" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderMutation.mutate({
                                    id: order.id,
                                    payload: { status: "served" },
                                  })
                                }
                                disabled={updateOrderMutation.isPending}
                                className="px-2.5 py-1 rounded bg-green-600 text-white text-[11px] font-bold hover:bg-green-700 disabled:opacity-50 inline-flex items-center gap-1"
                              >
                                {updateOrderMutation.isPending && updateOrderMutation.variables?.id === order.id && updateOrderMutation.variables?.payload?.status === "served" && (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                )}
                                Serve
                              </button>
                            )}
                            {!isPaid && order.status !== "cancelled" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderMutation.mutate({
                                    id: order.id,
                                    payload: { paymentStatus: "paid" },
                                  })
                                }
                                disabled={updateOrderMutation.isPending}
                                className="px-2.5 py-1 rounded border border-border bg-background text-foreground text-[11px] font-bold hover:bg-muted disabled:opacity-50 inline-flex items-center gap-1"
                              >
                                {updateOrderMutation.isPending && updateOrderMutation.variables?.id === order.id && updateOrderMutation.variables?.payload?.paymentStatus === "paid" && (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                )}
                                Mark Paid
                              </button>
                            )}
                            {isPaid && order.transactionId && (
                              <button
                                type="button"
                                onClick={() => setRefundOrderId(order.id)}
                                className="p-1.5 rounded border border-border text-muted-foreground hover:text-red-500 hover:border-red-500/40"
                                title="Refund"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </AdminTableCard>

      {/* Receipt Image Preview Modal */}
      {receiptOrder && receiptOrder.paymentProofUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setReceiptOrder(null)}
        >
          <div
            className="bg-card border border-border rounded-xl max-w-md w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Table #{receiptOrder.tableNumber || "?"} — Receipt
                </h3>
                <p className="text-xs text-muted-foreground font-mono">
                  Order Total: {formatCurrency(parseFloat(receiptOrder.totalAmount || "0"))}
                  {receiptOrder.ocrAmount ? ` · OCR: ${receiptOrder.ocrAmount} ETB` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-muted/30 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={receiptOrder.paymentProofUrl}
                alt="Payment receipt"
                className="max-h-[60vh] rounded-lg object-contain border border-border"
              />
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-border">
              <a
                href={receiptOrder.paymentProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Full Image
              </a>
              {receiptOrder.paymentStatus !== "paid" && (
                <button
                  type="button"
                  onClick={() => {
                    updateOrderMutation.mutate({
                      id: receiptOrder.id,
                      payload: { paymentStatus: "paid" },
                    });
                    setReceiptOrder(null);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-green-600 text-white text-xs font-bold hover:bg-green-700"
                >
                  Confirm Payment
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refundOrderId && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setRefundOrderId(null)}
        >
          <div
            className="bg-card border border-border rounded-xl max-w-sm w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground">Refund Order</h3>
              <button
                type="button"
                onClick={() => setRefundOrderId(null)}
                className="p-1 rounded hover:bg-muted text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Reason for refund..."
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-none focus:border-foreground"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundOrderId(null)}
                className="px-3 py-2 rounded-lg border border-border text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!refundReason.trim() || refundMutation.isPending}
                onClick={() => {
                  const order = orders.find((o) => o.id === refundOrderId);
                  if (order?.transactionId) {
                    refundMutation.mutate({
                      transactionId: order.transactionId,
                      reason: refundReason.trim(),
                    });
                  }
                }}
                className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold disabled:opacity-50"
              >
                {refundMutation.isPending ? "Refunding..." : "Confirm Refund"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
