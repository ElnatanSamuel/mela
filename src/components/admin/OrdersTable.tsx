"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Building2,
  Hash,
  MapPin,
  Banknote,
  CheckCircle2,
  Calendar,
} from "lucide-react";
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
import { formatCurrency } from "@/lib/utils";

export interface AdminOrderRow {
  id: string;
  total: string;
  status: string;
  createdAt: string;
  hotelName: string;
  hotelSlug: string;
  hotelLocation: string | null;
}

export function OrdersTable({ orders }: { orders: AdminOrderRow[] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.hotelName.toLowerCase().includes(q) ||
        (o.hotelLocation && o.hotelLocation.toLowerCase().includes(q)) ||
        o.status.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <AdminTableCard>
      <AdminTableToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        placeholder="Search ID, hotel, location, status..."
        rightText={`${paginated.length} on this page`}
        filters={
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">Status: All</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="served">Served</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className={TABLE_HEAD_ROW}>
              <AdminTh icon={<Hash className="w-3.5 h-3.5" />}>Order</AdminTh>
              <AdminTh icon={<Building2 className="w-3.5 h-3.5" />}>Hotel</AdminTh>
              <AdminTh icon={<MapPin className="w-3.5 h-3.5" />}>Location</AdminTh>
              <AdminTh icon={<Banknote className="w-3.5 h-3.5" />}>Amount</AdminTh>
              <AdminTh icon={<CheckCircle2 className="w-3.5 h-3.5" />}>Status</AdminTh>
              <AdminTh icon={<Calendar className="w-3.5 h-3.5" />} align="right">Date</AdminTh>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center">
                  <ShoppingBag className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs font-medium text-muted-foreground">
                    No orders found
                  </p>
                </td>
              </tr>
            ) : (
              paginated.map((order) => (
                <tr key={order.id} className={TABLE_TR}>
                  <td className={`${TABLE_TD} font-mono text-xs text-muted-foreground`}>
                    #{order.id.split("-")[0]}
                  </td>
                  <td className={TABLE_TD}>
                    <Link
                      href={`/admin/hotels/${order.hotelSlug}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {order.hotelName}
                    </Link>
                  </td>
                  <td className={`${TABLE_TD} text-muted-foreground`}>
                    {order.hotelLocation || "—"}
                  </td>
                  <td className={`${TABLE_TD} font-medium`}>
                    {formatCurrency(order.total)}
                  </td>
                  <td className={TABLE_TD}>
                    <AdminPill
                      variant={
                        order.status === "completed"
                          ? "green"
                          : order.status === "cancelled"
                            ? "red"
                            : order.status === "pending"
                              ? "amber"
                              : "blue"
                      }
                    >
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </AdminPill>
                  </td>
                  <td className={`${TABLE_TD} text-right`}>
                    <span className="text-xs text-foreground">
                      {new Date(order.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminTableFooter
        shown={paginated.length}
        total={filtered.length}
        label="results"
        page={safePage}
        pageSize={pageSize}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
      />
    </AdminTableCard>
  );
}
