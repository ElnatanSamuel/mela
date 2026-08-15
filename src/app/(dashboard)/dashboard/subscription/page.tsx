"use client";

import React from "react";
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

  const { data, isLoading } = useQuery<SubscriptionData>({
    queryKey: ["subscription"],
    queryFn: async () => {
      const res = await fetch("/api/subscription");
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const renewMutation = useMutation({
    mutationFn: async ({ paymentMethod }: { paymentMethod: string }) => {
      const res = await fetch("/api/subscription/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod }),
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

  const { hotel, invoices, settings } = data;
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
        <div className="bg-red-50 border border-red-200 rounded-[6px] p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
          <div>
            <p className="text-sm font-bold text-red-700">Subscription Expired</p>
            <p className="text-xs text-red-500">Please renew to continue using Mela</p>
          </div>
        </div>
      )}
      {statusParam === "cancelled" && (
        <div className="bg-red-50 border border-red-200 rounded-[6px] p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
          <div>
            <p className="text-sm font-bold text-red-700">Subscription Cancelled</p>
            <p className="text-xs text-red-500">Contact support to reactivate</p>
          </div>
        </div>
      )}
      {searchParams.get("paid") === "true" && (
        <div className="bg-green-50 border border-green-200 rounded-[6px] p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
          <div>
            <p className="text-sm font-bold text-green-700">Payment Successful</p>
            <p className="text-xs text-green-500">Your subscription has been renewed</p>
          </div>
        </div>
      )}

      {/* Current Plan */}
      <div className="bg-card border border-border rounded-[6px] p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-lg font-black text-foreground uppercase tracking-tight">Subscription</h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-1">Manage your plan</p>
          </div>
          <div className={cn(
            "px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border",
            isExpired ? "bg-red-50 text-red-600 border-red-200" :
            isTrial ? "bg-blue-50 text-blue-600 border-blue-200" :
            "bg-green-50 text-green-600 border-green-200"
          )}>
            {isExpired ? "Expired" : isTrial ? "Trial" : "Active"}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-muted rounded-[6px] p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1">Plan</p>
            <p className="text-sm font-bold text-foreground">{hotel.subscriptionPlan}</p>
          </div>
          <div className="bg-muted rounded-[6px] p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1">Status</p>
            <p className="text-sm font-bold text-foreground capitalize">{hotel.subscriptionStatus}</p>
          </div>
          <div className="bg-muted rounded-[6px] p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1">
              {isExpired ? "Expired" : isTrial ? "Trial Ends" : "Renews"}
            </p>
            <p className="text-sm font-bold text-foreground">
              {hotel.subscriptionExpiresAt
                ? new Date(hotel.subscriptionExpiresAt).toLocaleDateString()
                : "Never"}
            </p>
          </div>
          <div className="bg-muted rounded-[6px] p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1">Days Left</p>
            <p className={cn("text-sm font-bold", daysLeft <= 7 ? "text-red-500" : "text-foreground")}>
              {daysLeft}
            </p>
          </div>
        </div>
      </div>

      {/* Renewal */}
      <div className="bg-card border border-border rounded-[6px] p-6">
        <h2 className="text-sm font-black text-foreground uppercase tracking-tight mb-4">Renew Subscription</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => renewMutation.mutate({ paymentMethod: "chapa" })}
            disabled={renewMutation.isPending}
            className="flex-1 bg-primary text-primary-foreground px-6 py-4 rounded-[6px] text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center justify-center gap-2"
          >
            {renewMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                Pay with Chapa — {formatCurrency(settings.subscriptionPrice)}
              </>
            )}
          </button>
          <button
            onClick={() => renewMutation.mutate({ paymentMethod: "cash" })}
            disabled={renewMutation.isPending}
            className="flex-1 bg-card border border-border px-6 py-4 rounded-[6px] text-[10px] font-black uppercase tracking-widest hover:border-foreground/30 transition-all flex items-center justify-center gap-2 text-foreground"
          >
            <Shield className="w-4 h-4" />
            Mark as Paid (Cash)
          </button>
        </div>
        {renewMutation.isError && (
          <div className="bg-red-50 border border-red-200 rounded-[6px] p-3 mt-3">
            <p className="text-xs font-bold text-red-600">
              {renewMutation.error?.message || "Payment failed. Please try again."}
            </p>
          </div>
        )}
        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-3 text-center">
          {settings.subscriptionCycle === "yearly" ? "Annual" : "Monthly"} billing — {formatCurrency(settings.subscriptionPrice)}/{settings.subscriptionCycle === "yearly" ? "year" : "month"}
        </p>
      </div>

      {/* Invoice History */}
      <div className="bg-card border border-border rounded-[6px] p-6">
        <h2 className="text-sm font-black text-foreground uppercase tracking-tight mb-4">Billing History</h2>
        {invoices.length === 0 ? (
          <div className="text-center py-8">
            <Receipt className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">No invoices yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between p-4 bg-muted rounded-[6px] border border-border">
                <div>
                  <p className="text-xs font-bold text-foreground">{inv.description || "Subscription renewal"}</p>
                  <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                    {new Date(inv.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-black text-foreground">{formatCurrency(inv.amount)}</span>
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border",
                    inv.status === "paid" ? "bg-green-50 text-green-600 border-green-200" :
                    inv.status === "pending" ? "bg-amber-50 text-amber-600 border-amber-200" :
                    "bg-red-50 text-red-600 border-red-200"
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
