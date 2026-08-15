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
        <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Plans</h3>
        <button
          onClick={() => openModal()}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-[6px] text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center gap-2"
        >
          <Plus className="w-3 h-3" />
          Add Plan
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="text-center py-8 bg-muted rounded-[6px] border border-border">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">No plans created</p>
        </div>
      ) : (
        <div className="space-y-2">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "bg-card border rounded-[6px] p-4 flex items-center justify-between",
                plan.isActive ? "border-border" : "border-border opacity-60"
              )}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-foreground uppercase tracking-tight">{plan.name}</span>
                  <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                    {plan.billingCycle}
                  </span>
                  {!plan.isActive && (
                    <span className="text-[8px] font-black uppercase tracking-widest text-red-500 bg-red-50 px-1.5 py-0.5 rounded">
                      inactive
                    </span>
                  )}
                </div>
                <p className="text-sm font-black text-foreground mt-1">{formatCurrency(plan.price)}</p>
                {plan.features && plan.features.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {plan.features.slice(0, 3).map((f, i) => (
                      <span key={i} className="text-[8px] font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                        {f}
                      </span>
                    ))}
                    {plan.features.length > 3 && (
                      <span className="text-[8px] font-bold text-muted-foreground">+{plan.features.length - 3}</span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActiveMutation.mutate({ id: plan.id, isActive: !plan.isActive })}
                  className={cn(
                    "p-1.5 rounded-[4px] transition-colors",
                    plan.isActive ? "text-green-500 hover:bg-green-50" : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {plan.isActive ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => openModal(plan)}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-[4px] transition-colors"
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
        description="Subscription plan details"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate(formData);
          }}
          className="space-y-5"
        >
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">Name</label>
            <input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Premium"
              className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground uppercase text-foreground"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">Price (ETB)</label>
              <input
                required
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground text-foreground"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">Billing Cycle</label>
              <select
                value={formData.billingCycle}
                onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value as "monthly" | "yearly" })}
                className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground appearance-none uppercase text-foreground"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              className="w-full bg-muted border border-border rounded-[4px] px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground text-foreground resize-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 block">Features</label>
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
                placeholder="Add feature and press Enter"
                className="flex-1 bg-muted border border-border rounded-[4px] px-4 py-2 text-xs font-bold focus:outline-none focus:border-foreground text-foreground"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {formData.features.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1 bg-muted border border-border px-2 py-1 rounded text-[9px] font-bold text-foreground">
                  {f}
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, features: formData.features.filter((_, j) => j !== i) })}
                    className="text-muted-foreground hover:text-red-500"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={upsertMutation.isPending || !formData.name || !formData.price}
            className="w-full px-6 py-4 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-widest rounded-[4px] hover:bg-primary/90 shadow-lg flex justify-center items-center gap-2"
          >
            {upsertMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : editingPlan ? "Save Changes" : "Create Plan"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
