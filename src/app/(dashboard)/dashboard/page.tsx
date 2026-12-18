import React from "react";
import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import OverviewStats from "@/components/dashboard/OverviewStats";
import LiveOrderBoard from "@/components/dashboard/LiveOrderBoard";
import ServiceRequestPanel from "@/components/dashboard/ServiceRequestPanel";
import QuickActions from "@/components/dashboard/QuickActions";
import TipSummary from "@/components/dashboard/TipSummary";

export default async function DashboardPage() {
  const roleInfo = await getUserRole();

  if (roleInfo?.role === "waiter") {
    redirect("/dashboard/orders");
  }

  if (!roleInfo) redirect("/auth/login");

  const hotelId = roleInfo.hotelId || "";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">
            Dashboard
          </h1>
          <p className="text-muted-foreground text-xs mt-0.5">
            Hotel overview &amp; live operations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-card border border-border rounded-lg text-xs font-medium text-foreground shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            Last 7 days
          </span>
          {roleInfo.hotelName && (
            <span className="inline-flex items-center px-3 py-1.5 bg-card border border-border rounded-lg text-xs font-medium text-muted-foreground shadow-xs">
              {roleInfo.hotelName}
            </span>
          )}
        </div>
      </div>

      {/* Stat Cards + Charts */}
      <OverviewStats />

      {/* Quick Actions */}
      <QuickActions role={roleInfo.role} />

      {/* Service Requests + Live Orders Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-foreground">Live Orders</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Active right now</p>
          </div>
          <LiveOrderBoard initialOrders={[]} hotelId={hotelId || undefined} />
        </div>
        <div className="space-y-6">
          <TipSummary hotelId={hotelId} />
          <ServiceRequestPanel hotelId={hotelId} role={roleInfo.role} />
        </div>
      </section>
    </div>
  );
}
