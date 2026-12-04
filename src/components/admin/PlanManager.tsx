"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatCurrency, cn } from "@/lib/utils";
import {
  Plus,
  Loader2,
  Edit2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface Plan {
  id: string;
  name: string;
  price: string;
  billingCycle: string;
  features: string[];
  description: string | null;
  isActive: boolean;
}

export default function PlanManager() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    price: string;
    billingCycle: "monthly" | "yearly";
    description: string;
    features: string[];
  }>({
    name: "",
    price: "",
    billingCycle: "monthly",
    description: "",
    features: [],
  });
  const [featureInput, setFeatureInput] = useState("");

  const { data: plans = [], isLoading } = useQuery<Plan[]>({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const res = await fetch("/api/admin/subscription-plans");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (editingPlan) {
        const res = await fetch(`/api/admin/subscription-plans/${editingPlan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Failed to update");
        return res.json();
      } else {
        const res = await fetch("/api/admin/subscription-plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Failed to create");
        return res.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-plans"] });
      closeModal();
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/admin/subscription-plans/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-plans"] }),
  });

  const openModal = (plan?: Plan) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        name: plan.name,
        price: plan.price,
        billingCycle: plan.billingCycle as "monthly" | "yearly",
        description: plan.description || "",
        features: plan.features || [],
      });
    } else {
      setEditingPlan(null);
      setFormData({ name: "", price: "", billingCycle: "monthly", description: "", features: [] });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingPlan(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Plans</h3>
          <p className="text-xs text-muted-foreground">Tiers available to hotels</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-primary text-primary-foreground px-3 py-1.5 rounded-md text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Plan
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="text-center py-6 bg-muted/40 rounded-lg border border-border">
          <p className="text-xs text-muted-foreground">No plans created yet</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "bg-background border rounded-lg p-3.5 flex items-start justify-between gap-3",
                plan.isActive ? "border-border" : "border-border opacity-60"
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-foreground">{plan.name}</span>
                  <span className="text-[11px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-md capitalize">
                    {plan.billingCycle}
                  </span>
                  {!plan.isActive && (
                    <span className="text-[11px] font-medium text-red-500 bg-red-500/10 px-2 py-0.5 rounded-md">
                      Inactive
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-foreground mt-1">{formatCurrency(plan.price)}</p>
                {plan.features && plan.features.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {plan.features.slice(0, 3).map((f, i) => (
                      <span key={i} className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                        {f}
                      </span>
                    ))}
                    {plan.features.length > 3 && (
                      <span className="text-[11px] text-muted-foreground">+{plan.features.length - 3}</span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => toggleActiveMutation.mutate({ id: plan.id, isActive: !plan.isActive })}
                  className={cn(
                    "p-1.5 rounded-md transition-colors cursor-pointer",
                    plan.isActive ? "text-green-600 hover:bg-green-500/10" : "text-muted-foreground hover:bg-muted"
                  )}
                  title={plan.isActive ? "Deactivate" : "Activate"}
                >
                  {plan.isActive ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => openModal(plan)}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors cursor-pointer"
                  title="Edit"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingPlan ? "Edit Plan" : "New Plan"}
        description="Configure plan pricing, cycle, and features"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate(formData);
          }}
          className="space-y-4"
        >
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Plan Name</label>
            <input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Starter, Pro, Enterprise"
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-foreground"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Price (ETB)</label>
              <input
                required
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Billing Cycle</label>
              <select
                value={formData.billingCycle}
                onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value as "monthly" | "yearly" })}
                className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-foreground"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-foreground resize-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Features</label>
            <div className="flex gap-2 mb-2">
              <input
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && featureInput.trim()) {
                    e.preventDefault();
                    setFormData({ ...formData, features: [...formData.features, featureInput.trim()] });
                    setFeatureInput("");
                  }
                }}
                placeholder="Type a feature and press Enter"
                className="flex-1 bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-foreground"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {formData.features.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 bg-muted border border-border px-2.5 py-1 rounded-md text-xs text-foreground">
                  {f}
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, features: formData.features.filter((_, j) => j !== i) })}
                    className="text-muted-foreground hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
          {upsertMutation.isError && (
            <p className="text-xs text-red-500">Failed to save plan. Please try again.</p>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={upsertMutation.isPending || !formData.name || !formData.price}
              className="px-4 py-2 bg-primary text-primary-foreground text-xs font-medium rounded-md hover:opacity-90 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {upsertMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingPlan ? "Save Changes" : "Create Plan"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
