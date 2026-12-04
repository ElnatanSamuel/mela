"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  Plus,
  MapPin,
  Phone,
  Loader2,
  Building2,
  ArrowRightLeft,
  Calendar,
  Check,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface Branch {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  phone: string | null;
  subscriptionStatus: string;
  subscriptionExpiresAt: string | null;
  createdAt: string;
}

interface BranchData {
  parent: Branch | null;
  branches: Branch[];
  total: number;
}

const SHARED_ITEMS = ["Subscription", "Menu Items", "Categories", "Promo Codes"];
const SEPARATE_ITEMS = ["Tables", "Orders", "Staff", "Inventory", "Settings"];

export default function BranchManager({ hotelId, currentHotelId }: { hotelId: string; currentHotelId?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    location: "",
    phone: "",
  });

  const activeBranchId = currentHotelId || hotelId;

  const { data, isLoading } = useQuery<BranchData>({
    queryKey: ["branches", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/hotels/${hotelId}/branches`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch(`/api/hotels/${hotelId}/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create branch");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["branches", hotelId] });
      setIsModalOpen(false);
      setFormData({ name: "", slug: "", location: "", phone: "" });
    },
  });

  const switchMutation = useMutation({
    mutationFn: async (branchId: string) => {
      const res = await fetch("/api/branch/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId }),
      });
      if (!res.ok) throw new Error("Failed to switch");
      return res.json();
    },
    onSuccess: () => {
      router.push("/dashboard");
      router.refresh();
    },
  });

  const goBackMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/branch/switch", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      router.push("/dashboard");
      router.refresh();
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isOnBranch = activeBranchId !== hotelId;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Branches
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {data?.total || 0} location{(data?.total || 0) !== 1 ? "s" : ""} in this group
          </p>
        </div>
        <div className="flex gap-2">
          {isOnBranch && (
            <button
              onClick={() => goBackMutation.mutate()}
              disabled={goBackMutation.isPending}
              className="bg-card border border-border px-4 py-2.5 rounded-[6px] text-[10px] font-black uppercase tracking-widest hover:border-foreground/30 transition-all flex items-center gap-2 text-foreground"
            >
              {goBackMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowRightLeft className="w-3.5 h-3.5" />
              )}
              Back to Main
            </button>
          )}
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-primary text-primary-foreground px-4 py-2.5 rounded-[6px] text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Branch
          </button>
        </div>
      </div>

      {/* Main Hotel (Parent) */}
      {data?.parent && (
        <div className={cn(
          "bg-card border rounded-[6px] p-5",
          activeBranchId === hotelId ? "border-primary" : "border-border"
        )}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-primary/10 rounded-[6px]">
              <Building2 className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-primary">
                Main Hotel (Group HQ)
              </p>
              <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
                {data.parent.name}
              </h3>
            </div>
            {activeBranchId === hotelId && (
              <span className="ml-auto px-2 py-0.5 bg-primary/10 text-primary rounded text-[8px] font-black uppercase tracking-widest">
                Active
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold text-muted-foreground">
            {data.parent.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {data.parent.location}
              </span>
            )}
            {data.parent.phone && (
              <span className="flex items-center gap-1">
                <Phone className="w-3 h-3" /> {data.parent.phone}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Branches */}
      {data?.branches.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-[6px]">
          <Building2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            No branches yet
          </p>
          <p className="text-[10px] font-bold text-muted-foreground/60 mt-1">
            Add a branch to manage multiple locations
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {data?.branches.map((branch) => {
            const isActive = activeBranchId === branch.id;
            return (
              <div
                key={branch.id}
                className={cn(
                  "bg-card border rounded-[6px] p-4",
                  isActive ? "border-primary" : "border-border hover:border-muted-foreground/30"
                )}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-black text-foreground uppercase tracking-tight">
                      {branch.name}
                    </h3>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border",
                        branch.subscriptionStatus === "active"
                          ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20"
                          : branch.subscriptionStatus === "trialing"
                          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
                          : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
                      )}
                    >
                      {branch.subscriptionStatus}
                    </span>
                    {isActive && (
                      <span className="px-2 py-0.5 bg-primary/10 text-primary rounded text-[8px] font-black uppercase tracking-widest">
                        Active
                      </span>
                    )}
                  </div>
                  {!isActive && (
                    <button
                      type="button"
                      aria-label={`Switch to ${branch.name}`}
                      onClick={() => switchMutation.mutate(branch.id)}
                      disabled={switchMutation.isPending}
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-[4px] transition-colors"
                      title="Switch to this branch"
                    >
                      {switchMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowRightLeft className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[9px] font-bold text-muted-foreground mb-3">
                  {branch.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" /> {branch.location}
                    </span>
                  )}
                  {branch.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-2.5 h-2.5" /> {branch.phone}
                    </span>
                  )}
                </div>
                {/* Shared vs Separate */}
                <div className="flex flex-wrap gap-4 text-[8px]">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-black uppercase tracking-widest text-muted-foreground">Shared:</span>
                    {SHARED_ITEMS.map((item) => (
                      <span key={item} className="flex items-center gap-0.5 px-1.5 py-0.5 bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 rounded font-bold">
                        <Check className="w-2 h-2" /> {item}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-black uppercase tracking-widest text-muted-foreground">Separate:</span>
                    {SEPARATE_ITEMS.map((item) => (
                      <span key={item} className="flex items-center gap-0.5 px-1.5 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 rounded font-bold">
                        <X className="w-2 h-2" /> {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New Branch"
        description="Add a new location to this hotel group"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(formData);
          }}
          className="space-y-5"
        >
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">
              Branch Name
            </label>
            <input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Bole Branch"
              className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground uppercase text-foreground"
            />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">
              URL Slug
            </label>
            <input
              required
              value={formData.slug}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  slug: e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, ""),
                })
              }
              placeholder="e.g. bole"
              className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground text-foreground"
            />
              <p className="text-[9px] font-bold text-muted-foreground mt-1">
                Guest menu URL: /guest/{formData.slug || "[slug]"} (branch slug is the hotel slug)
              </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">
                Location
              </label>
              <input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g. Bole, Addis Ababa"
                className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground text-foreground"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">
                Phone
              </label>
              <input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+251 9XX XXX XXX"
                className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground text-foreground"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending || !formData.name || !formData.slug}
            className="w-full px-6 py-4 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-widest rounded-[4px] hover:bg-primary/90 flex justify-center items-center gap-2"
          >
            {createMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              "Create Branch"
            )}
          </button>
        </form>
      </Modal>
    </div>
  );
}
