"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Search, Loader2, Building2, MapPin, Phone, CheckCircle2, FileText, CreditCard, ExternalLink } from "lucide-react";
import {
  OnboardHotelButton,
  HotelRowActions,
} from "@/components/admin/HotelActions";
import { Modal } from "@/components/ui/Modal";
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
import { useToastStore } from "@/lib/toast-store";

interface Hotel {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  location: string | null;
  phone: string | null;
  vatNumber: string | null;
  status: string;
  subscriptionPlan?: string;
  businessLicenseNumber?: string | null;
  businessLicenseUrl?: string | null;
  applicantName?: string | null;
  applicantEmail?: string | null;
  settings: { vatRate: number; serviceChargeRate: number } | undefined;
}

export default function HotelDirectoryPage() {
  const [search, setSearch] = useState("");
  const [allHotels, setAllHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [reviewHotel, setReviewHotel] = useState<Hotel | null>(null);

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate invite");
      await navigator.clipboard?.writeText(data.inviteUrl).catch(() => {});
      addToast(`Invite link copied for ${inviteEmail.trim()}`, "success");
      setInviteEmail("");
    } catch (err: any) {
      addToast(err.message, "error");
    } finally {
      setInviting(false);
    }
  };

  const fetchHotels = () => {
    setLoading(true);
    fetch("/api/hotels")
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load hotels");
        return r.json();
      })
      .then((data) => {
        setAllHotels(
          data.map((h: any) => ({
            ...h,
            status: h.status || "approved",
            settings: h.settings as { vatRate: number; serviceChargeRate: number } | undefined,
          })),
        );
      })
      .catch((err: any) => {
        addToast(err?.message || "Failed to load hotels", "error");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchHotels(); }, []);

  const { addToast } = useToastStore();

  const handleStatusUpdate = async (hotelId: string, status: string) => {
    setActionLoading(hotelId);
    try {
      const res = await fetch(`/api/hotels/${hotelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update status");
      }
      addToast(`Hotel status updated to ${status}`, "success");
      fetchHotels();
    } catch (err: any) {
      addToast(err.message, "error");
    } finally {
      setActionLoading(null);
    }
  };

  const locations = useMemo(
    () => Array.from(new Set(allHotels.map((h) => h.location).filter(Boolean) as string[])).sort(),
    [allHotels],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return allHotels.filter((h) => {
      if (statusFilter !== "all" && h.status !== statusFilter) return false;
      if (locationFilter !== "all" && (h.location || "") !== locationFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        (h.location && h.location.toLowerCase().includes(q)) ||
        h.slug.toLowerCase().includes(q)
      );
    });
  }, [allHotels, statusFilter, locationFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const statusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <AdminPill variant="green">Approved</AdminPill>;
      case "pending":
        return <AdminPill variant="amber">Pending</AdminPill>;
      case "rejected":
        return <AdminPill variant="red">Rejected</AdminPill>;
      default:
        return <AdminPill variant="neutral">{status}</AdminPill>;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Hotels
          </h2>
          <p className="text-muted-foreground text-xs mt-0.5">
            Manage all platform hotels
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleGenerateInvite} className="flex items-center gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Owner email for invite..."
              className="bg-card border border-border rounded-md px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none w-52"
            />
            <button
              type="submit"
              disabled={inviting || !inviteEmail.trim()}
              className="bg-secondary text-secondary-foreground px-3.5 py-2 rounded-md text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {inviting ? "..." : "Copy Invite"}
            </button>
          </form>
          <OnboardHotelButton onSuccess={fetchHotels} />
        </div>
      </div>

      <AdminTableCard>
        <AdminTableToolbar
          search={search}
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          placeholder="Search name, slug, location..."
          rightText={`${paginated.length} on this page`}
          filters={
            <>
              <select
                value={locationFilter}
                onChange={(e) => { setLocationFilter(e.target.value); setPage(1); }}
                className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
              >
                <option value="all">Location: All</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
              >
                <option value="all">Status: All</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </>
          }
        />

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground/40 mx-auto" />
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Search className="w-7 h-7 text-muted-foreground/40 mx-auto" />
              <p className="text-xs font-medium text-muted-foreground">
                No hotels found
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className={TABLE_HEAD_ROW}>
                  <AdminTh icon={<Building2 className="w-3.5 h-3.5" />}>Hotel</AdminTh>
                  <AdminTh icon={<MapPin className="w-3.5 h-3.5" />}>Location</AdminTh>
                  <AdminTh icon={<Phone className="w-3.5 h-3.5" />}>Phone</AdminTh>
                  <AdminTh icon={<CreditCard className="w-3.5 h-3.5" />}>Plan</AdminTh>
                  <AdminTh icon={<FileText className="w-3.5 h-3.5" />}>License</AdminTh>
                  <AdminTh icon={<CheckCircle2 className="w-3.5 h-3.5" />}>Status</AdminTh>
                  <AdminTh align="right">Actions</AdminTh>
                </tr>
              </thead>
              <tbody>
                {paginated.map((hotel) => (
                  <tr key={hotel.id} className={TABLE_TR}>
                    <td className={TABLE_TD}>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-muted text-foreground rounded-md flex items-center justify-center font-semibold text-xs overflow-hidden border border-border shrink-0">
                          {hotel.logoUrl ? (
                            <img src={hotel.logoUrl} alt="" className="w-full h-full object-contain" />
                          ) : (
                            hotel.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {hotel.name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            /{hotel.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={`${TABLE_TD} text-muted-foreground`}>
                      {hotel.location || "—"}
                    </td>
                    <td className={`${TABLE_TD} text-muted-foreground`}>
                      {hotel.phone || "—"}
                    </td>
                    <td className={TABLE_TD}>
                      <span className="text-xs font-medium text-foreground">
                        {hotel.subscriptionPlan || "Standard"}
                      </span>
                    </td>
                    <td className={TABLE_TD}>
                      {hotel.businessLicenseUrl || hotel.businessLicenseNumber ? (
                        <button
                          type="button"
                          onClick={() => setReviewHotel(hotel)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {hotel.businessLicenseNumber || "View license"}
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className={TABLE_TD}>
                      <div className="flex items-center gap-2">
                        {statusBadge(hotel.status)}
                        {hotel.status === "pending" && (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleStatusUpdate(hotel.id, "approved")}
                              disabled={actionLoading === hotel.id}
                              className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-600 text-[11px] font-medium hover:bg-green-500/20 disabled:opacity-50 cursor-pointer"
                            >
                              {actionLoading === hotel.id ? "..." : "Approve"}
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(hotel.id, "rejected")}
                              disabled={actionLoading === hotel.id}
                              className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 text-[11px] font-medium hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {hotel.status === "rejected" && (
                          <button
                            onClick={() => handleStatusUpdate(hotel.id, "pending")}
                            disabled={actionLoading === hotel.id}
                            className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 text-[11px] font-medium hover:bg-amber-500/20 disabled:opacity-50 cursor-pointer"
                          >
                            {actionLoading === hotel.id ? "..." : "Reconsider"}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className={`${TABLE_TD} text-right`}>
                      <div className="flex justify-end">
                        <HotelRowActions hotel={hotel} onMutate={fetchHotels} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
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

      <Modal
        isOpen={!!reviewHotel}
        onClose={() => setReviewHotel(null)}
        title={reviewHotel ? `Review: ${reviewHotel.name}` : "Review Hotel"}
      >
        {reviewHotel && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-muted/40 border border-border rounded-lg p-3.5 text-xs">
              <div>
                <p className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Hotel</p>
                <p className="font-semibold text-foreground mt-0.5">{reviewHotel.name}</p>
                <p className="text-muted-foreground">/{reviewHotel.slug}</p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Plan</p>
                <p className="font-semibold text-foreground mt-0.5">{reviewHotel.subscriptionPlan || "Standard"}</p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Applicant</p>
                <p className="font-medium text-foreground mt-0.5">{reviewHotel.applicantName || "—"}</p>
                <p className="text-muted-foreground">{reviewHotel.applicantEmail || "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Contact & Location</p>
                <p className="font-medium text-foreground mt-0.5">{reviewHotel.phone || "—"}</p>
                <p className="text-muted-foreground">{reviewHotel.location || "—"}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Business License {reviewHotel.businessLicenseNumber ? `(${reviewHotel.businessLicenseNumber})` : ""}
                </p>
                {reviewHotel.businessLicenseUrl && (
                  <a
                    href={reviewHotel.businessLicenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Open full file
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {reviewHotel.businessLicenseUrl ? (
                reviewHotel.businessLicenseUrl.toLowerCase().endsWith(".pdf") ? (
                  <iframe
                    src={reviewHotel.businessLicenseUrl}
                    title="Business License"
                    className="w-full h-72 rounded-lg border border-border bg-muted"
                  />
                ) : (
                  <img
                    src={reviewHotel.businessLicenseUrl}
                    alt="Business License"
                    className="w-full max-h-80 object-contain rounded-lg border border-border bg-muted/30"
                  />
                )
              ) : (
                <p className="text-xs text-muted-foreground italic">No license file uploaded.</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              {reviewHotel.status !== "rejected" && (
                <button
                  type="button"
                  disabled={actionLoading === reviewHotel.id}
                  onClick={async () => {
                    await handleStatusUpdate(reviewHotel.id, "rejected");
                    setReviewHotel(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-red-500/10 text-red-600 text-xs font-bold uppercase tracking-wider hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
                >
                  Reject
                </button>
              )}
              {reviewHotel.status !== "approved" && (
                <button
                  type="button"
                  disabled={actionLoading === reviewHotel.id}
                  onClick={async () => {
                    await handleStatusUpdate(reviewHotel.id, "approved");
                    setReviewHotel(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-green-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-green-700 disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading === reviewHotel.id ? "Saving..." : "Accept & Activate"}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
