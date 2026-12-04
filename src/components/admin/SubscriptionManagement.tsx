"use client";

import React, { useState, useMemo } from "react";
import { 
  Building2,
  RotateCw,
  Power,
  CheckCircle2,
  Calendar,
  Layers,
} from "lucide-react";
import { manageHotelSubscription } from "@/lib/actions";
import { formatDistanceToNow } from "date-fns";
import ActionMenu from "@/components/ui/ActionMenu";
import { Modal } from "@/components/ui/Modal";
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

interface Hotel {
  id: string;
  name: string;
  slug: string;
  subscriptionPlan?: string;
  subscriptionPlanId?: string | null;
  subscriptionExpiresAt: string | null;
  location: string | null;
  logoUrl: string | null;
}

interface PlanOption {
  id: string;
  name: string;
  price: string;
  billingCycle: string;
}

export function SubscriptionTable({ hotels, plans = [] }: { hotels: any[]; plans?: PlanOption[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [planModalHotel, setPlanModalHotel] = useState<Hotel | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  const openPlanModal = (hotel: Hotel) => {
    setPlanModalHotel(hotel);
    setSelectedPlanId(hotel.subscriptionPlanId || plans[0]?.id || "");
  };

  const handlePlanSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planModalHotel) return;
    const plan = plans.find((p) => p.id === selectedPlanId);
    if (!plan) return;
    setSavingPlan(true);
    try {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + (plan.billingCycle === "yearly" ? 365 : 30));
      await manageHotelSubscription(planModalHotel.id, "update_plan", {
        planId: plan.id,
        planName: plan.name,
        expiresAt: expiresAt.toISOString(),
      });
      setPlanModalHotel(null);
    } finally {
      setSavingPlan(false);
    }
  };

  const filteredHotels = useMemo(() => {
    return hotels.filter(h => {
      const matchesSearch = h.name.toLowerCase().includes(search.toLowerCase()) || h.slug.toLowerCase().includes(search.toLowerCase());
      const isExpired = h.subscriptionExpiresAt && new Date(h.subscriptionExpiresAt) < new Date();
      
      if (filter === "active") return matchesSearch && (!h.subscriptionExpiresAt || !isExpired);
      if (filter === "expired") return matchesSearch && (h.subscriptionExpiresAt && isExpired);
      return matchesSearch;
    });
  }, [hotels, search, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredHotels.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedHotels = filteredHotels.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <AdminTableCard>
      <AdminTableToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        placeholder="Search hotels, slugs..."
        rightText={`${paginatedHotels.length} on this page`}
        filters={
          <select
            value={filter}
            onChange={(e) => { setFilter(e.target.value); setPage(1); }}
            className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">Status: All</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
          </select>
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className={TABLE_HEAD_ROW}>
              <AdminTh icon={<Building2 className="w-3.5 h-3.5" />}>Hotel</AdminTh>
              <AdminTh icon={<Layers className="w-3.5 h-3.5" />}>Plan</AdminTh>
              <AdminTh icon={<CheckCircle2 className="w-3.5 h-3.5" />}>Status</AdminTh>
              <AdminTh icon={<Calendar className="w-3.5 h-3.5" />}>Expires</AdminTh>
              <AdminTh align="right">Actions</AdminTh>
            </tr>
          </thead>
          <tbody>
            {paginatedHotels.map((hotel) => {
              const isExpired = hotel.subscriptionExpiresAt && new Date(hotel.subscriptionExpiresAt) < new Date();
              return (
                <tr key={hotel.id} className={TABLE_TR}>
                  <td className={TABLE_TD}>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-muted rounded-md flex items-center justify-center overflow-hidden border border-border shrink-0">
                        {hotel.logoUrl ? (
                          <img src={hotel.logoUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Building2 className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{hotel.name}</p>
                        <p className="text-xs text-muted-foreground">/{hotel.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className={TABLE_TD}>
                    <AdminPill variant="blue">
                      {hotel.subscriptionPlan || "Standard"}
                    </AdminPill>
                  </td>
                  <td className={TABLE_TD}>
                    {isExpired ? (
                      <AdminPill variant="red">Expired</AdminPill>
                    ) : (
                      <AdminPill variant="green">Active</AdminPill>
                    )}
                  </td>
                  <td className={TABLE_TD}>
                    <p className="text-sm text-foreground">
                      {hotel.subscriptionExpiresAt ? new Date(hotel.subscriptionExpiresAt).toLocaleDateString() : "No Expiry"}
                    </p>
                    {hotel.subscriptionExpiresAt && (
                      <p className={`text-xs ${isExpired ? "text-red-500" : "text-muted-foreground"}`}>
                        {isExpired ? "Expired " : "Due "}
                        {formatDistanceToNow(new Date(hotel.subscriptionExpiresAt), { addSuffix: true })}
                      </p>
                    )}
                  </td>
                  <td className={`${TABLE_TD} text-right`}>
                    <ActionMenu
                      actions={[
                        ...(plans.length > 0
                          ? [{ label: "Change Plan", icon: <Layers className="w-3.5 h-3.5" />, onClick: () => openPlanModal(hotel) }]
                          : []),
                        { label: "Renew", icon: <RotateCw className="w-3.5 h-3.5" />, onClick: () => manageHotelSubscription(hotel.id, "restart") },
                        { label: "Stop", icon: <Power className="w-3.5 h-3.5" />, onClick: () => manageHotelSubscription(hotel.id, "terminate"), danger: true },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AdminTableFooter
        shown={paginatedHotels.length}
        total={filteredHotels.length}
        label="results"
        page={safePage}
        pageSize={pageSize}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
      />

      <Modal
        isOpen={!!planModalHotel}
        onClose={() => setPlanModalHotel(null)}
        title="Assign Plan"
        description={planModalHotel ? `Select a subscription plan for ${planModalHotel.name}` : undefined}
      >
        <form onSubmit={handlePlanSave} className="space-y-4">
          <div className="space-y-2">
            {plans.map((plan) => (
              <label
                key={plan.id}
                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedPlanId === plan.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="planId"
                    value={plan.id}
                    checked={selectedPlanId === plan.id}
                    onChange={() => setSelectedPlanId(plan.id)}
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">{plan.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{plan.billingCycle}</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-foreground">
                  {formatCurrency(plan.price)}
                </span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalHotel(null)}
              className="px-4 py-2 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPlan || !selectedPlanId}
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {savingPlan ? "Saving..." : "Assign Plan"}
            </button>
          </div>
        </form>
      </Modal>
    </AdminTableCard>
  );
}
