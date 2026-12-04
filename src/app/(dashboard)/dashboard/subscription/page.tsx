"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatCurrency, cn } from "@/lib/utils";
import {
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Receipt,
  Shield,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

interface SubscriptionData {
  hotel: {
    id: string;
    subscriptionPlan: string;
    subscriptionPlanId?: string | null;
    subscriptionExpiresAt: string | null;
    subscriptionStatus: string;
    trialStartedAt: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
  };
  invoices: {
    id: string;
    amount: string;
    status: string;
    description: string | null;
    periodStart: string;
    periodEnd: string;
    paidAt: string | null;
    createdAt: string;
  }[];
  plans: {
    id: string;
    name: string;
    price: string;
    billingCycle: string;
    features: string[];
    description: string | null;
  }[];
  settings: {
    subscriptionPrice: string;
    subscriptionCycle: string;
    trialDays: number;
  };
}

export default function SubscriptionPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const paidParam = searchParams.get("paid");
  const txRefParam = searchParams.get("tx_ref");

  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [confirmState, setConfirmState] = useState<"idle" | "verifying" | "confirmed" | "error">("idle");

  useEffect(() => {
    if (paidParam !== "true" || !txRefParam) return;
    let cancelled = false;
    let attempts = 0;
    setConfirmState("verifying");

    const confirmPayment = async () => {
      attempts += 1;
      try {
        const res = await fetch("/api/subscription/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ txRef: txRefParam }),
        });
        if (cancelled) return;
        if (res.ok) {
          setConfirmState("confirmed");
          queryClient.invalidateQueries({ queryKey: ["subscription"] });
          return;
        }
      } catch {
        // Retry below
      }
      if (!cancelled && attempts < 4) {
        setTimeout(confirmPayment, 2500);
      } else if (!cancelled) {
        setConfirmState("error");
        queryClient.invalidateQueries({ queryKey: ["subscription"] });
      }
    };

    confirmPayment();
    return () => { cancelled = true; };
  }, [paidParam, txRefParam, queryClient]);

  const { data, isLoading } = useQuery<SubscriptionData>({
    queryKey: ["subscription"],
    queryFn: async () => {
      const res = await fetch("/api/subscription");
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  useEffect(() => {
    if (data && !selectedPlanId) {
      setSelectedPlanId(data.hotel.subscriptionPlanId || data.plans[0]?.id || "");
    }
  }, [data, selectedPlanId]);

  const renewMutation = useMutation({
    mutationFn: async ({ paymentMethod, planId }: { paymentMethod: string; planId?: string }) => {
      const res = await fetch("/api/subscription/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod, planId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create invoice");
      }
      return res.json();
    },
    onSuccess: (data) => {
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["subscription"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription"] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const { hotel, invoices, plans, settings } = data;
  const activePlan = plans.find((p) => p.id === selectedPlanId);
  const displayPrice = activePlan?.price || settings.subscriptionPrice;
  const displayCycle = activePlan?.billingCycle || settings.subscriptionCycle;
  const isExpired = hotel.subscriptionExpiresAt && new Date(hotel.subscriptionExpiresAt) < new Date();
  const isTrial = hotel.subscriptionStatus === "trialing";
  const expiryDate = hotel.subscriptionExpiresAt ? new Date(hotel.subscriptionExpiresAt) : null;
  const now = new Date();
  const daysLeft = expiryDate
    ? Math.max(0, Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      {/* Status Banner */}
      {statusParam === "expired" && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-red-700 dark:text-red-400">Subscription Expired</p>
            <p className="text-xs text-red-600/80 dark:text-red-400/80">Please renew to continue using Mela</p>
          </div>
        </div>
      )}
      {statusParam === "cancelled" && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-red-700 dark:text-red-400">Subscription Cancelled</p>
            <p className="text-xs text-red-600/80 dark:text-red-400/80">Contact support to reactivate</p>
          </div>
        </div>
      )}
      {paidParam === "true" && confirmState === "verifying" && (
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
          <div>
            <p className="text-sm font-bold text-blue-700 dark:text-blue-400">Verifying Payment...</p>
            <p className="text-xs text-blue-600/80 dark:text-blue-400/80">Confirming your Chapa transaction</p>
          </div>
        </div>
      )}
      {paidParam === "true" && confirmState === "error" && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-red-700 dark:text-red-400">Payment Not Verified</p>
            <p className="text-xs text-red-600/80 dark:text-red-400/80">Please contact support if you were charged</p>
          </div>
        </div>
      )}
      {paidParam === "true" && (confirmState === "confirmed" || !txRefParam) && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-green-700 dark:text-green-400">Payment Successful</p>
            <p className="text-xs text-green-600/80 dark:text-green-400/80">Your subscription has been renewed</p>
          </div>
        </div>
      )}

      {/* Current Plan */}
      <div className="bg-card border border-border rounded-xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">Subscription</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Manage your plan and billing</p>
          </div>
          <div className={cn(
            "px-3 py-1 rounded-md text-xs font-medium border",
            isExpired ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25" :
            isTrial ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25" :
            "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/25"
          )}>
            {isExpired ? "Expired" : isTrial ? "Trial" : "Active"}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1">Plan</p>
            <p className="text-sm font-semibold text-foreground">{hotel.subscriptionPlan}</p>
          </div>
          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1">Status</p>
            <p className="text-sm font-semibold text-foreground capitalize">{hotel.subscriptionStatus}</p>
          </div>
          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1">
              {isExpired ? "Expired" : isTrial ? "Trial Ends" : "Renews"}
            </p>
            <p className="text-sm font-semibold text-foreground">
              {hotel.subscriptionExpiresAt
                ? new Date(hotel.subscriptionExpiresAt).toLocaleDateString()
                : "Never"}
            </p>
          </div>
          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1">Days Left</p>
            <p className={cn("text-sm font-semibold", daysLeft <= 7 ? "text-red-500" : "text-foreground")}>
              {daysLeft}
            </p>
          </div>
        </div>
      </div>

      {/* Plans & Renewal */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {plans.length > 0 ? "Choose a Plan & Renew" : "Renew Subscription"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {plans.length > 0 ? "Select a plan tier and payment method" : "Extend your active subscription"}
          </p>
        </div>

        {plans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {plans.map((plan) => {
              const selected = selectedPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={cn(
                    "text-left p-4 rounded-xl border transition-all cursor-pointer",
                    selected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-foreground/30"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{plan.name}</span>
                    <span className="text-[11px] font-medium text-muted-foreground capitalize bg-muted px-2 py-0.5 rounded-md">
                      {plan.billingCycle}
                    </span>
                  </div>
                  <p className="text-xl font-bold text-foreground mt-2">{formatCurrency(plan.price)}</p>
                  {plan.description && (
                    <p className="text-xs text-muted-foreground mt-1">{plan.description}</p>
                  )}
                  {plan.features && plan.features.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {plan.features.map((f, i) => (
                        <li key={i} className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => renewMutation.mutate({ paymentMethod: "chapa", planId: selectedPlanId || undefined })}
            disabled={renewMutation.isPending}
            className="flex-1 bg-primary text-primary-foreground px-5 py-3 rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
          >
            {renewMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                Pay with Chapa — {formatCurrency(displayPrice)}
              </>
            )}
          </button>
          <button
            onClick={() => renewMutation.mutate({ paymentMethod: "cash", planId: selectedPlanId || undefined })}
            disabled={renewMutation.isPending}
            className="flex-1 bg-card border border-border px-5 py-3 rounded-lg text-xs font-semibold hover:bg-muted transition-colors flex items-center justify-center gap-2 text-foreground cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            Request Cash Renewal
          </button>
        </div>
        {renewMutation.isError && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
            <p className="text-xs font-medium text-red-600">
              {renewMutation.error?.message || "Payment failed. Please try again."}
            </p>
          </div>
        )}
        <p className="text-xs text-muted-foreground text-center">
          {displayCycle === "yearly" ? "Annual" : "Monthly"} billing — {formatCurrency(displayPrice)}/{displayCycle === "yearly" ? "year" : "month"}
        </p>
      </div>

      {/* Invoice History */}
      <div className="bg-card border border-border rounded-xl p-6 shadow-xs">
        <h2 className="text-base font-semibold text-foreground mb-4">Billing History</h2>
        {invoices.length === 0 ? (
          <div className="text-center py-8">
            <Receipt className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No invoices yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between p-4 bg-muted/40 rounded-lg border border-border">
                <div>
                  <p className="text-sm font-medium text-foreground">{inv.description || "Subscription renewal"}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(inv.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-foreground">{formatCurrency(inv.amount)}</span>
                  <span className={cn(
                    "px-2.5 py-0.5 rounded-md text-xs font-medium border capitalize",
                    inv.status === "paid" ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/25" :
                    inv.status === "pending" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25" :
                    "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25"
                  )}>
                    {inv.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
