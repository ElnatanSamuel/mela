import React from "react";
import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import BillingManager from "@/components/dashboard/BillingManager";

export default async function BillingPage() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) redirect("/auth/login");
  if (!["owner", "manager"].includes(roleInfo.role)) redirect("/dashboard/orders");

  return <BillingManager hotelId={roleInfo.hotelId} />;
}
