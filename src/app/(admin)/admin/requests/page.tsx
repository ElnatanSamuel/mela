"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Inbox,
  Search,
  Loader2,
  MapPin,
  Phone,
  Mail,
  User,
  CreditCard,
  FileText,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  RotateCcw,
  Eye,
} from "lucide-react";
import { AdminPill } from "@/components/admin/AdminTable";
import { Modal } from "@/components/ui/Modal";
import { useToastStore } from "@/lib/toast-store";
import { cn } from "@/lib/utils";

interface HotelRequest {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  phone: string | null;
  status: "pending" | "approved" | "rejected";
  subscriptionPlan: string;
  businessLicenseNumber: string | null;
  businessLicenseUrl: string | null;
  applicantName: string | null;
  applicantEmail: string | null;
  createdAt: string;
}

type StatusTab = "pending" | "approved" | "rejected" | "all";

export default function HotelRequestsPage() {
  const [hotels, setHotels] = useState<HotelRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StatusTab>("pending");
  const [search, setSearch] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<HotelRequest | null>(null);
  const { addToast } = useToastStore();

  const fetchRequests = () => {
    setLoading(true);
    fetch("/api/hotels")
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load hotel requests");
        return r.json();
      })
      .then((data) => {
        setHotels(
          data.map((h: any) => ({
            ...h,
            status: (h.status || "approved") as HotelRequest["status"],
          }))
        );
      })
      .catch((err: any) => {
        addToast(err?.message || "Failed to load hotel requests", "error");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleStatusUpdate = async (
    hotelId: string,
    status: "pending" | "approved" | "rejected"
  ) => {
    setActionLoading(hotelId);
    try {
      const res = await fetch(`/api/hotels/${hotelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update request");
      }
      addToast(
        status === "approved"
          ? "Hotel approved and activated"
          : status === "rejected"
          ? "Hotel request rejected"
          : "Hotel moved back to pending",
        "success"
      );
      fetchRequests();
      window.dispatchEvent(new Event("tona-hotels-updated"));
    } catch (err: any) {
      addToast(err?.message || "Failed to update request", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const h of hotels) {
      if (h.status === "pending") pending++;
      else if (h.status === "approved") approved++;
      else if (h.status === "rejected") rejected++;
    }
    return { pending, approved, rejected, all: hotels.length };
  }, [hotels]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hotels.filter((h) => {
      if (tab !== "all" && h.status !== tab) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.slug.toLowerCase().includes(q) ||
        (h.location && h.location.toLowerCase().includes(q)) ||
        (h.applicantName && h.applicantName.toLowerCase().includes(q)) ||
        (h.applicantEmail && h.applicantEmail.toLowerCase().includes(q)) ||
        (h.businessLicenseNumber &&
          h.businessLicenseNumber.toLowerCase().includes(q))
      );
    });
  }, [hotels, tab, search]);

  const statusPill = (status: HotelRequest["status"]) => {
    if (status === "approved") return <AdminPill variant="green">Approved</AdminPill>;
    if (status === "rejected") return <AdminPill variant="red">Rejected</AdminPill>;
    return <AdminPill variant="amber">Pending</AdminPill>;
  };

  const isPdf = (url: string | null) =>
    Boolean(url && url.toLowerCase().split("?")[0].endsWith(".pdf"));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Hotel Requests
          </h2>
          <p className="text-muted-foreground text-xs mt-0.5">
            Review incoming hotel applications, verify business licenses, and approve accounts
          </p>
        </div>
        <Link
          href="/admin/hotels"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-muted transition-colors w-fit"
        >
          <Building2 className="w-3.5 h-3.5" />
          All Hotels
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
              key: "approved" as const,
              label: "Approved",
              count: counts.approved,
              icon: CheckCircle2,
              accent: "text-green-500",
            },
            {
              key: "rejected" as const,
              label: "Rejected",
              count: counts.rejected,
              icon: XCircle,
              accent: "text-red-500",
            },
            {
              key: "all" as const,
              label: "All Submissions",
              count: counts.all,
              icon: Inbox,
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
          {(["pending", "approved", "rejected", "all"] as StatusTab[]).map(
            (key) => (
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
                {key} ({counts[key]})
              </button>
            )
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hotel, owner, license..."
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
          <Inbox className="w-8 h-8 text-muted-foreground/40 mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            No {tab === "all" ? "" : tab} hotel requests
          </p>
          <p className="text-xs text-muted-foreground">
            {tab === "pending"
              ? "New hotel applications submitted from the website will appear here."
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
                {/* Header row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-foreground truncate">
                        {req.name}
                      </h3>
                      {statusPill(req.status)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      /{req.slug} · Submitted{" "}
                      {new Date(req.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 text-primary text-xs font-semibold shrink-0">
                    <CreditCard className="w-3.5 h-3.5" />
                    {req.subscriptionPlan || "Standard"}
                  </span>
                </div>

                {/* Details grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-muted/40 border border-border/70 rounded-lg p-3.5">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <User className="w-3.5 h-3.5 shrink-0 text-foreground/70" />
                    <span className="truncate text-foreground font-medium">
                      {req.applicantName || "No contact name"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="w-3.5 h-3.5 shrink-0 text-foreground/70" />
                    <span className="truncate">
                      {req.applicantEmail || "No email"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="w-3.5 h-3.5 shrink-0 text-foreground/70" />
                    <span className="truncate">{req.phone || "No phone"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-foreground/70" />
                    <span className="truncate">
                      {req.location || "No location"}
                    </span>
                  </div>
                </div>

                {/* Business License Row */}
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/60 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Business License
                      </p>
                      <p className="text-xs font-semibold text-foreground truncate">
                        {req.businessLicenseNumber || "Not provided"}
                      </p>
                    </div>
                  </div>
                  {req.businessLicenseUrl ? (
                    <button
                      type="button"
                      onClick={() => setReviewing(req)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground transition-colors cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Inspect
                    </button>
                  ) : (
                    <span className="text-[11px] text-muted-foreground italic">
                      No file
                    </span>
                  )}
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                <Link
                  href={`/admin/hotels/${req.id}`}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  Open Hotel Page →
                </Link>

                <div className="flex items-center gap-2">
                  {req.status === "pending" && (
                    <>
                      <button
                        type="button"
                        disabled={actionLoading === req.id}
                        onClick={() => handleStatusUpdate(req.id, "rejected")}
                        className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading === req.id}
                        onClick={() => handleStatusUpdate(req.id, "approved")}
                        className="px-3.5 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                      >
                        {actionLoading === req.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        Accept
                      </button>
                    </>
                  )}
                  {req.status === "rejected" && (
                    <button
                      type="button"
                      disabled={actionLoading === req.id}
                      onClick={() => handleStatusUpdate(req.id, "pending")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reconsider
                    </button>
                  )}
                  {req.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => setReviewing(req)}
                      className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                    >
                      View License
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* License & Application Review Modal */}
      <Modal
        isOpen={!!reviewing}
        onClose={() => setReviewing(null)}
        size="lg"
        title={reviewing ? reviewing.name : "Review Request"}
        description={
          reviewing
            ? `/${reviewing.slug} · ${reviewing.subscriptionPlan || "Standard"} Plan`
            : undefined
        }
      >
        {reviewing && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/40 border border-border rounded-lg p-3.5 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Applicant
                </p>
                <p className="font-semibold text-foreground mt-0.5">
                  {reviewing.applicantName || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Email
                </p>
                <p className="font-medium text-foreground mt-0.5 truncate">
                  {reviewing.applicantEmail || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Phone
                </p>
                <p className="font-medium text-foreground mt-0.5">
                  {reviewing.phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Location
                </p>
                <p className="font-medium text-foreground mt-0.5">
                  {reviewing.location || "—"}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Business License{" "}
                  {reviewing.businessLicenseNumber
                    ? `· ${reviewing.businessLicenseNumber}`
                    : ""}
                </p>
                {reviewing.businessLicenseUrl && (
                  <a
                    href={reviewing.businessLicenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Open in new tab
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {reviewing.businessLicenseUrl ? (
                isPdf(reviewing.businessLicenseUrl) ? (
                  <iframe
                    src={reviewing.businessLicenseUrl}
                    title="Business License PDF"
                    className="w-full h-96 rounded-lg border border-border bg-muted"
                  />
                ) : (
                  <img
                    src={reviewing.businessLicenseUrl}
                    alt="Business License"
                    className="w-full max-h-[420px] object-contain rounded-lg border border-border bg-muted/30"
                  />
                )
              ) : (
                <div className="p-8 text-center border border-dashed border-border rounded-lg text-xs text-muted-foreground">
                  No business license document uploaded.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              {reviewing.status !== "rejected" && (
                <button
                  type="button"
                  disabled={actionLoading === reviewing.id}
                  onClick={async () => {
                    await handleStatusUpdate(reviewing.id, "rejected");
                    setReviewing(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Reject
                </button>
              )}
              {reviewing.status !== "approved" && (
                <button
                  type="button"
                  disabled={actionLoading === reviewing.id}
                  onClick={async () => {
                    await handleStatusUpdate(reviewing.id, "approved");
                    setReviewing(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading === reviewing.id
                    ? "Saving..."
                    : "Accept & Activate"}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
