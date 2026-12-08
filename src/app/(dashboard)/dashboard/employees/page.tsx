import React from "react";
import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import EmployeeManager from "@/components/dashboard/EmployeeManager";

export default async function EmployeesPage() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) redirect("/auth/login");
  if (!["owner", "manager"].includes(roleInfo.role)) redirect("/dashboard/orders");

  return <EmployeeManager hotelId={roleInfo.hotelId} />;
}
