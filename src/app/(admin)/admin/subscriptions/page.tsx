import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { hotels, systemSettings, subscriptionPlans, subscriptionInvoices } from "@/db/schema";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { 
  TrendingUp, 
  Clock, 
  ShieldCheck, 
  Settings,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { approveCashSubscription, declineCashSubscription } from "@/lib/actions";
import { SubscriptionTable } from "@/components/admin/SubscriptionManagement";
import PlanManager from "@/components/admin/PlanManager";
import AdminPaymentAccountsManager from "@/components/admin/AdminPaymentAccountsManager";
import type { PaymentAccount } from "@/lib/payment-accounts";
import Link from "next/link";

export default async function SubscriptionsDashboard() {
  const [settings] = await db.select().from(systemSettings).limit(1);

  const hotelsWithSubs = await db.select().from(hotels).where(isNull(hotels.parentId)).orderBy(desc(hotels.createdAt));

  const plans = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.isActive, true));

  const pendingCashRequests = await db
    .select({
      id: subscriptionInvoices.id,
      amount: subscriptionInvoices.amount,
      description: subscriptionInvoices.description,
      paymentMethod: subscriptionInvoices.paymentMethod,
      paymentReference: subscriptionInvoices.paymentReference,
      createdAt: subscriptionInvoices.createdAt,
      hotelName: hotels.name,
    })
    .from(subscriptionInvoices)
    .innerJoin(hotels, eq(subscriptionInvoices.hotelId, hotels.id))
    .where(
      and(
        eq(subscriptionInvoices.status, "pending"),
        ne(subscriptionInvoices.paymentMethod, "chapa")
      )
    )
    .orderBy(desc(subscriptionInvoices.createdAt));

  const activeSubsCount = hotelsWithSubs.filter(h => {
    if (!h.subscriptionExpiresAt) return true;
    return new Date(h.subscriptionExpiresAt) > new Date();
  }).length;

  const totalMRR = hotelsWithSubs.reduce((sum, h) => {
    if (!h.subscriptionExpiresAt || new Date(h.subscriptionExpiresAt) < new Date()) return sum;
    const plan = plans.find(p => p.id === h.subscriptionPlanId);
    const rawPrice = Number(plan?.price || settings?.subscriptionPrice || 0);
    const cycle = plan?.billingCycle || settings?.subscriptionCycle || "monthly";
    return sum + (cycle === "yearly" ? rawPrice / 12 : rawPrice);
  }, 0);

  const expiringSoon = hotelsWithSubs.filter(h => {
    if (!h.subscriptionExpiresAt) return false;
    const diff = new Date(h.subscriptionExpiresAt).getTime() - new Date().getTime();
    return diff > 0 && diff < 7 * 24 * 60 * 60 * 1000;
  }).length;

  const stats = [
    { label: "Active Subscriptions", value: activeSubsCount, icon: ShieldCheck },
    { label: "Monthly Revenue", value: formatCurrency(String(totalMRR)), icon: TrendingUp },
    { label: "Expiring Soon", value: expiringSoon, icon: Clock },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Subscriptions
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Manage hotel plans, billing cycles, and renewals
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card border border-border rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
              <div className="p-2 bg-muted rounded-lg">
                <stat.icon className="w-4 h-4 text-foreground" />
              </div>
            </div>
            <p className="text-2xl font-bold text-foreground tracking-tight">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {pendingCashRequests.length > 0 && (
            <div className="bg-card border border-amber-500/30 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Pending Subscription Payments ({pendingCashRequests.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Verify the CBE or Telebirr transaction number before approving
                  </p>
                </div>
              </div>
              <div className="divide-y divide-border">
                {pendingCashRequests.map((req) => (
                  <div key={req.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground truncate">{req.hotelName}</p>
                        {req.paymentMethod && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-primary/10 text-primary">
                            {req.paymentMethod}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {formatCurrency(req.amount)} · {req.description || "Subscription renewal"}
                      </p>
                      {req.paymentReference && (
                        <p className="text-xs font-mono text-foreground">
                          Txn: <span className="font-bold">{req.paymentReference}</span>
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <form
                        action={async () => {
                          "use server";
                          await approveCashSubscription(req.id);
                        }}
                      >
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve
                        </button>
                      </form>
                      <form
                        action={async () => {
                          "use server";
                          await declineCashSubscription(req.id);
                        }}
                      >
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Decline
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <SubscriptionTable hotels={hotelsWithSubs} plans={plans} />
        </div>

        <div className="lg:col-span-4 space-y-6">
          <AdminPaymentAccountsManager
            initialAccounts={
              Array.isArray(settings?.paymentAccounts)
                ? (settings.paymentAccounts as PaymentAccount[])
                : []
            }
          />

          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
            <PlanManager />
          </div>

          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Default Fallback Price</h3>
                <p className="text-xs text-muted-foreground">Used when no plan is assigned</p>
              </div>
              <Link
                href="/admin/settings"
                className="p-2 rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Edit in Settings"
              >
                <Settings className="w-4 h-4" />
              </Link>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-foreground">
                {formatCurrency(settings?.subscriptionPrice || "0")}
              </span>
              <span className="text-xs text-muted-foreground">
                / {settings?.subscriptionCycle || "month"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
