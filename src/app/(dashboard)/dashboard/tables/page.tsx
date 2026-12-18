import React from "react";
import TableManager from "@/components/dashboard/TableManager";
import { getUserRole } from "@/lib/auth-utils";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { hotels } from "@/db/schema";
import { eq } from "drizzle-orm";

export default async function TablesPage() {
  const roleInfo = await getUserRole();
  if (!roleInfo) redirect("/auth/login");

  let settings = {};
  if (roleInfo.hotelId) {
    const [hotel] = await db
      .select({ settings: hotels.settings })
      .from(hotels)
      .where(eq(hotels.id, roleInfo.hotelId))
      .limit(1);
    settings = (hotel?.settings as any) || {};
  }

  return (
    <div className="animate-in fade-in duration-300">
      <TableManager hotelId={roleInfo.hotelId || ""} settings={settings} />
    </div>
  );
}
