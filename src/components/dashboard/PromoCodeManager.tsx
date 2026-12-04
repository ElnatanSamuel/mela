"use client";

import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { formatCurrency } from "@/lib/utils";
import {
  Plus,
  Loader2,
  Power,
  PowerOff,
  Tag,
  Percent,
  Calendar,
  Edit2,
  Trash2,
  Banknote,
  CheckCircle2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import ActionMenu from "@/components/ui/ActionMenu";
import { useToastStore } from "@/lib/toast-store";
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

interface PromoCode {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: string;
  minOrderAmount: string;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  validFrom: string;
  validUntil: string | null;
}

export default function PromoCodeManager() {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editCode, setEditCode] = useState<PromoCode | null>(null);
  const [deleteCode, setDeleteCode] = useState<PromoCode | null>(null);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");

  const { data: promoCodeList = [] } = useQuery<PromoCode[]>({
    queryKey: ["promo-codes"],
    queryFn: () => fetchJson("/api/promo-codes"),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/promo-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          discountType,
          discountValue,
          minOrderAmount: minOrderAmount || "0",
          maxUses: maxUses ? parseInt(maxUses) : 0,
          validFrom: validFrom || undefined,
          validUntil: validUntil || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to create promo code");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-codes"] });
      addToast("Promo code created", "success");
      closeModal();
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to create promo code", "error");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<PromoCode> & { id: string }) => {
      const res = await fetch(`/api/promo-codes/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update promo code");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-codes"] });
      addToast("Promo code updated", "success");
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to update promo code", "error");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/promo-codes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete promo code");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-codes"] });
      addToast("Promo code deleted", "success");
      setDeleteCode(null);
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to delete promo code", "error");
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/promo-codes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error("Failed to toggle promo code");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-codes"] });
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to update promo code", "error");
    },
  });

  const openCreateModal = () => {
    setEditCode(null);
    setCode("");
    setDiscountType("percentage");
    setDiscountValue("");
    setMinOrderAmount("");
    setMaxUses("");
    setValidFrom("");
    setValidUntil("");
    setIsModalOpen(true);
  };

  const openEditModal = (promo: PromoCode) => {
    setEditCode(promo);
    setCode(promo.code);
    setDiscountType(promo.discountType);
    setDiscountValue(promo.discountValue);
    setMinOrderAmount(promo.minOrderAmount);
    setMaxUses(promo.maxUses.toString());
    setValidFrom(promo.validFrom ? new Date(promo.validFrom).toISOString().slice(0, 16) : "");
    setValidUntil(promo.validUntil ? new Date(promo.validUntil).toISOString().slice(0, 16) : "");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditCode(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editCode) {
      updateMutation.mutate({
        id: editCode.id,
        code,
        discountType,
        discountValue,
        minOrderAmount: minOrderAmount || "0",
        maxUses: maxUses ? parseInt(maxUses) : 0,
        validFrom: validFrom || undefined,
        validUntil: validUntil || undefined,
      });
      closeModal();
    } else {
      createMutation.mutate();
    }
  };

  const usagePercent = (used: number, max: number) => {
    if (max === 0) return 0;
    return Math.min(100, Math.round((used / max) * 100));
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return promoCodeList.filter((p) => {
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "inactive" && p.isActive) return false;
      if (!q) return true;
      return p.code.toLowerCase().includes(q);
    });
  }, [promoCodeList, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-foreground tracking-tight">
            Promo Codes
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Discount codes for guest orders
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Code
        </button>
      </div>

      <AdminTableCard>
        <AdminTableToolbar
          search={search}
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          placeholder="Search promo codes..."
          rightText={`${paginated.length} on this page`}
          filters={
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
            >
              <option value="all">Status: All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={TABLE_HEAD_ROW}>
                <AdminTh icon={<Tag className="w-3.5 h-3.5" />}>Code</AdminTh>
                <AdminTh icon={<Percent className="w-3.5 h-3.5" />}>Discount</AdminTh>
                <AdminTh icon={<Banknote className="w-3.5 h-3.5" />}>Min Order</AdminTh>
                <AdminTh>Usage</AdminTh>
                <AdminTh icon={<Calendar className="w-3.5 h-3.5" />}>Valid</AdminTh>
                <AdminTh icon={<CheckCircle2 className="w-3.5 h-3.5" />}>Status</AdminTh>
                <AdminTh align="right">Actions</AdminTh>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <Tag className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-xs font-medium text-muted-foreground">
                      No promo codes found
                    </p>
                  </td>
                </tr>
              ) : (
                paginated.map((promo) => (
                  <tr key={promo.id} className={TABLE_TR}>
                    <td className={`${TABLE_TD} font-semibold`}>
                      {promo.code}
                    </td>
                    <td className={TABLE_TD}>
                      {promo.discountType === "percentage"
                        ? `${promo.discountValue}%`
                        : formatCurrency(promo.discountValue)}
                    </td>
                    <td className={`${TABLE_TD} text-muted-foreground`}>
                      {parseFloat(promo.minOrderAmount) > 0
                        ? formatCurrency(promo.minOrderAmount)
                        : "—"}
                    </td>
                    <td className={TABLE_TD}>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
                          {promo.usedCount}/{promo.maxUses || "∞"}
                        </span>
                        {promo.maxUses > 0 && (
                          <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full"
                              style={{ width: `${usagePercent(promo.usedCount, promo.maxUses)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className={`${TABLE_TD} text-xs text-muted-foreground`}>
                      {promo.validUntil
                        ? `${new Date(promo.validFrom).toLocaleDateString()} – ${new Date(promo.validUntil).toLocaleDateString()}`
                        : `From ${new Date(promo.validFrom).toLocaleDateString()}`}
                    </td>
                    <td className={TABLE_TD}>
                      <button
                        type="button"
                        onClick={() =>
                          toggleActiveMutation.mutate({
                            id: promo.id,
                            isActive: !promo.isActive,
                          })
                        }
                        disabled={toggleActiveMutation.isPending}
                        className="cursor-pointer"
                        title="Toggle active"
                      >
                        <AdminPill variant={promo.isActive ? "green" : "neutral"}>
                          {promo.isActive ? "Active" : "Inactive"}
                        </AdminPill>
                      </button>
                    </td>
                    <td className={`${TABLE_TD} text-right`}>
                      <ActionMenu
                        actions={[
                          {
                            label: promo.isActive ? "Deactivate" : "Activate",
                            icon: promo.isActive ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />,
                            onClick: () => toggleActiveMutation.mutate({ id: promo.id, isActive: !promo.isActive }),
                          },
                          { label: "Edit", icon: <Edit2 className="w-3.5 h-3.5" />, onClick: () => openEditModal(promo) },
                          { label: "Delete", icon: <Trash2 className="w-3.5 h-3.5" />, onClick: () => setDeleteCode(promo), danger: true },
                        ]}
                      />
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

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editCode ? "Edit Promo Code" : "Create Promo Code"}
        description={editCode ? "Update promo code" : "Add a discount code"}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">
              Code
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="SUMMER20"
              className="w-full bg-muted border border-border rounded-[4px] px-4 py-3 text-xs font-bold focus:outline-none focus:border-foreground uppercase tracking-wider"
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-2">
              Discount Type
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDiscountType("percentage")}
                className={`flex-1 py-3 rounded-[4px] text-[10px] font-black uppercase tracking-widest border transition-all ${
                  discountType === "percentage"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border"
                }`}
              >
                <Percent className="w-3.5 h-3.5 mx-auto mb-0.5" />
                Percentage
              </button>
              <button
                type="button"
                onClick={() => setDiscountType("fixed")}
                className={`flex-1 py-3 rounded-[4px] text-[10px] font-black uppercase tracking-widest border transition-all ${
                  discountType === "fixed"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border"
                }`}
              >
                Fixed Amount
              </button>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">
              {discountType === "percentage" ? "Discount (%)" : "Discount Amount (ETB)"}
            </label>
            <input
              required
              type="number"
              min="0"
              step="any"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="w-full bg-muted border border-border rounded-[4px] px-4 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">
                Min Order Amount
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-muted border border-border rounded-[4px] px-4 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">
                Max Uses
              </label>
              <input
                type="number"
                min="0"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="0 = unlimited"
                className="w-full bg-muted border border-border rounded-[4px] px-4 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">
                Valid From
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={validFrom ? validFrom.split("T")[0] || validFrom.slice(0, 10) : ""}
                  onChange={(e) => {
                    const date = e.target.value;
                    const time = validFrom?.split("T")[1] || "00:00";
                    setValidFrom(`${date}T${time}`);
                  }}
                  className="w-full bg-muted border border-border rounded-[4px] px-3 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
                />
                <input
                  type="time"
                  value={validFrom?.split("T")[1] || ""}
                  onChange={(e) => {
                    const date = validFrom?.split("T")[0] || "";
                    setValidFrom(`${date}T${e.target.value}`);
                  }}
                  className="w-full bg-muted border border-border rounded-[4px] px-3 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground block mb-1">
                Valid Until
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={validUntil ? validUntil.split("T")[0] || validUntil.slice(0, 10) : ""}
                  onChange={(e) => {
                    const date = e.target.value;
                    const time = validUntil?.split("T")[1] || "23:59";
                    setValidUntil(`${date}T${time}`);
                  }}
                  className="w-full bg-muted border border-border rounded-[4px] px-3 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
                />
                <input
                  type="time"
                  value={validUntil?.split("T")[1] || ""}
                  onChange={(e) => {
                    const date = validUntil?.split("T")[0] || "";
                    setValidUntil(`${date}T${e.target.value}`);
                  }}
                  className="w-full bg-muted border border-border rounded-[4px] px-3 py-3 text-xs font-bold focus:outline-none focus:border-foreground"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending}
            className="w-full bg-primary text-primary-foreground py-4 rounded-[6px] text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all disabled:opacity-50"
          >
            {createMutation.isPending || updateMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
            ) : editCode ? (
              "Update Promo Code"
            ) : (
              "Create Promo Code"
            )}
          </button>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteCode}
        onClose={() => setDeleteCode(null)}
        onConfirm={() => deleteMutation.mutate(deleteCode!.id)}
        title="Delete Promo Code"
        message={`Are you sure you want to delete "${deleteCode?.code}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
