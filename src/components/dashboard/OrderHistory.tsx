"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/utils";
import {
  AdminPill,
  AdminTableCard,
  AdminTableToolbar,
  AdminTableFooter,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";
import {
  Loader2,
  CreditCard,
  Banknote,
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

      <AdminTableCard>
        <AdminTableToolbar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search by order ID..."
          rightText={`${filteredOrders.length} shown`}
        />

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={TABLE_HEAD_ROW}>
                <AdminTh>Order</AdminTh>
                <AdminTh>Status</AdminTh>
                <AdminTh>Payment</AdminTh>
                <AdminTh>Type</AdminTh>
                <AdminTh align="right">Total</AdminTh>
                <AdminTh align="right">Date</AdminTh>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <Receipt className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-xs font-medium text-muted-foreground">
                      {search ? "No matching orders" : "No orders yet"}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className={TABLE_TR}>
                    <td className={`${TABLE_TD} font-mono text-muted-foreground`}>
                      {order.id.slice(0, 8)}...
                    </td>
                    <td className={TABLE_TD}>
                      <AdminPill
                        variant={
                          order.status === "completed" ? "green" :
                          order.status === "cancelled" ? "red" :
                          order.status === "pending" ? "amber" : "blue"
                        }
                      >
                        {order.status}
                      </AdminPill>
                    </td>
                    <td className={TABLE_TD}>
                      <AdminPill
                        variant={
                          order.paymentStatus === "paid" ? "green" :
                          order.paymentStatus === "unpaid" ? "amber" : "neutral"
                        }
                      >
                        {order.paymentStatus}
                      </AdminPill>
                    </td>
                    <td className={TABLE_TD}>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        {order.orderType === "digital" ? <CreditCard className="w-3 h-3" /> : <Banknote className="w-3 h-3" />}
                        {order.orderType}
                      </span>
                    </td>
                    <td className={`${TABLE_TD} text-right font-semibold text-foreground`}>
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className={`${TABLE_TD} text-right text-muted-foreground`}>
                      {new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminTableFooter
          shown={filteredOrders.length}
          total={data?.total || 0}
          label="orders"
          page={page + 1}
          pageSize={limit}
          totalPages={Math.max(1, totalPages)}
          onPageChange={(p) => setPage(Math.max(0, p - 1))}
          onPageSizeChange={() => {}}
        />
      </AdminTableCard>
    </div>
  );
}
