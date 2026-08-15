import React from "react";
import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import OrderHistory from "@/components/dashboard/OrderHistory";

export default async function OrderHistoryPage() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) redirect("/auth/login");

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <OrderHistory />
    </div>
  );
}
