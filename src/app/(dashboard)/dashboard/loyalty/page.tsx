import React from "react";
import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import LoyaltyCustomers from "@/components/dashboard/LoyaltyCustomers";

export default async function LoyaltyPage() {
  const roleInfo = await getUserRole();

  if (!roleInfo) redirect("/auth/login");
  if (roleInfo.role === "waiter") redirect("/dashboard/orders");

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">Loyalty</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Your regulars</p>
      </div>
      <LoyaltyCustomers hotelId={roleInfo.hotelId || ""} />
    </div>
  );
}
