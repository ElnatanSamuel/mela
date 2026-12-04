import React from "react";
import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import RevenueAnalytics from "@/components/dashboard/RevenueAnalytics";

export default async function AnalyticsPage() {
  const roleInfo = await getUserRole();

  // Financial data is strictly for Admins/Owners
  if (roleInfo?.role === 'waiter') {
    redirect("/dashboard/orders");
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">Analytics</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Revenue and payment insights.</p>
      </div>
      
      <div className="bg-card border border-border rounded-xl p-6">
        <RevenueAnalytics />
      </div>
    </div>
  );
}
