import React from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getUserRole } from "@/lib/auth-utils";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const roleInfo = await getUserRole();

  if (!roleInfo) {
    redirect("/auth/login");
  }

  if (roleInfo.role === 'platform_admin') {
    redirect("/admin");
  }

  if (!["owner", "manager", "waiter"].includes(roleInfo.role)) {
    redirect("/auth/login");
  }

  const cookieStore = await cookies();
  const branchId = cookieStore.get("mela-branch")?.value;
  const isOnBranch = !!branchId && branchId !== roleInfo.hotelId;

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      <DashboardSidebar role={roleInfo.role} email={roleInfo.email} isOnBranch={isOnBranch} branchName={isOnBranch ? roleInfo.hotelName || undefined : undefined} />

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b border-border flex items-center justify-between pl-14 pr-6 md:px-8 bg-card shrink-0">
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 bg-neutral-900 dark:bg-primary text-white dark:text-primary-foreground text-[10px] font-black uppercase tracking-widest rounded-lg">
              {roleInfo.role === "owner" ? "Owner" : roleInfo.role === "manager" ? "Manager" : "Waiter"}
            </div>
            {isOnBranch && (
              <div className="px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 text-xs font-medium rounded-lg">
                Branch: {roleInfo.hotelName}
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hidden sm:inline">
              {roleInfo.email}
            </span>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-6 md:p-8">{children}</div>
      </main>
    </div>
  );
}
