"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Receipt,
  Search,
  Loader2,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Hash,
} from "lucide-react";
import { AdminPill } from "@/components/admin/AdminTable";
import { useToastStore } from "@/lib/toast-store";
import { cn, formatCurrency } from "@/lib/utils";

interface SubscriptionRequest {
  id: string;
  hotelId: string;
  hotelName: string;
  hotelSlug: string;
  subscriptionPlan: string;
  amount: string;
  status: "pending" | "paid" | "failed" | "refunded";
  paymentMethod: string | null;
  paymentReference: string | null;
  description: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string | null;
  createdAt: string;
}

type StatusTab = "pending" | "paid" | "failed" | "all";

export default function SubscriptionRequestsPage() {
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StatusTab>("pending");
  const [search, setSearch] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { addToast } = useToastStore();

  const fetchRequests = () => {
    setLoading(true);
    fetch("/api/admin/subscription-requests")
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load subscription requests");
        return r.json();
      })
      .then((data) => {
        setRequests(Array.isArray(data) ? data : []);
      })
      .catch((err: any) => {
        addToast(err?.message || "Failed to load subscription requests", "error");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleAction = async (invoiceId: string, action: "approve" | "decline") => {
    setActionLoading(invoiceId);
    try {
      const res = await fetch("/api/admin/subscription-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update subscription request");
      }
      addToast(
        action === "approve"
          ? "Subscription payment approved"
          : "Subscription payment declined",
        "success"
      );
      fetchRequests();
      window.dispatchEvent(new Event("tona-subscriptions-updated"));
    } catch (err: any) {
      addToast(err?.message || "Failed to update request", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let paid = 0;
    let failed = 0;
    for (const r of requests) {
      if (r.status === "pending") pending++;
      else if (r.status === "paid") paid++;
      else if (r.status === "failed") failed++;
    }
    return { pending, paid, failed, all: requests.length };
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (tab !== "all" && r.status !== tab) return false;
      if (!q) return true;
      return (
        r.hotelName.toLowerCase().includes(q) ||
        r.hotelSlug.toLowerCase().includes(q) ||
        (r.paymentReference && r.paymentReference.toLowerCase().includes(q)) ||
        (r.paymentMethod && r.paymentMethod.toLowerCase().includes(q)) ||
        (r.description && r.description.toLowerCase().includes(q))
      );
    });
  }, [requests, tab, search]);

  const statusPill = (status: SubscriptionRequest["status"]) => {
    if (status === "paid") return <AdminPill variant="green">Paid</AdminPill>;
    if (status === "failed") return <AdminPill variant="red">Declined</AdminPill>;
    if (status === "refunded") return <AdminPill variant="neutral">Refunded</AdminPill>;
    return <AdminPill variant="amber">Pending</AdminPill>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Subscription Requests
          </h2>
          <p className="text-muted-foreground text-xs mt-0.5">
            Verify CBE, Telebirr, or cash transfer references and activate hotel renewals
          </p>
        </div>
        <Link
          href="/admin/subscriptions"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-muted transition-colors w-fit"
        >
          <CreditCard className="w-3.5 h-3.5" />
          Subscriptions Overview
        </Link>
      </div>

      {/* Status Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          [
            {
              key: "pending" as const,
              label: "Pending Review",
              count: counts.pending,
              icon: Clock,
              accent: "text-amber-500",
            },
            {
              key: "paid" as const,
              label: "Approved / Paid",
              count: counts.paid,
              icon: CheckCircle2,
              accent: "text-green-500",
            },
            {
              key: "failed" as const,
              label: "Declined / Failed",
              count: counts.failed,
              icon: XCircle,
              accent: "text-red-500",
            },
            {
              key: "all" as const,
              label: "All Payments",
              count: counts.all,
              icon: Receipt,
              accent: "text-primary",
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "text-left bg-card border rounded-xl p-4 transition-all cursor-pointer",
                active
                  ? "border-primary ring-1 ring-primary/30"
                  : "border-border hover:border-foreground/30"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {item.label}
                </span>
                <Icon className={cn("w-4 h-4", item.accent)} />
              </div>
              <p className="text-2xl font-bold text-foreground tabular-nums">
                {item.count}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(["pending", "paid", "failed", "all"] as StatusTab[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer",
                tab === key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              {key === "paid" ? "approved" : key === "failed" ? "declined" : key} ({counts[key]})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hotel, txn ref, method..."
            className="w-full bg-background border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="bg-card border border-border rounded-xl p-16 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground mx-auto" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-14 text-center space-y-2">
          <Receipt className="w-8 h-8 text-muted-foreground/40 mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            No {tab === "all" ? "" : tab === "paid" ? "approved" : tab === "failed" ? "declined" : tab} subscription requests
          </p>
          <p className="text-xs text-muted-foreground">
            {tab === "pending"
              ? "When a hotel submits a CBE, Telebirr, or cash renewal payment, it will appear here."
              : "Try switching tabs or clearing your search."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((req) => (
            <div
              key={req.id}
              className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-foreground/25 transition-colors"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-foreground truncate">
                        {req.hotelName}
                      </h3>
                      {statusPill(req.status)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      /{req.hotelSlug} · {req.subscriptionPlan || "Standard"} Plan
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-bold text-foreground tabular-nums">
                      {formatCurrency(req.amount)}
                    </p>
                    {req.paymentMethod && (
                      <span className="inline-block mt-0.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-primary/10 text-primary">
                        {req.paymentMethod}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-muted/40 border border-border/70 rounded-lg p-3.5">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Hash className="w-3.5 h-3.5 shrink-0 text-foreground/70" />
                    <span className="truncate font-mono text-foreground font-semibold">
                      {req.paymentReference || "No reference"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="w-3.5 h-3.5 shrink-0 text-foreground/70" />
                    <span className="truncate">
                      {new Date(req.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {req.description && (
                    <div className="sm:col-span-2 text-muted-foreground truncate">
                      {req.description}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                <Link
                  href={`/admin/hotels/${req.hotelId}`}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  View Hotel →
                </Link>

                {req.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actionLoading === req.id}
                      onClick={() => handleAction(req.id, "decline")}
                      className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading === req.id}
                      onClick={() => handleAction(req.id, "approve")}
                      className="px-3.5 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                    >
                      {actionLoading === req.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Approve
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
