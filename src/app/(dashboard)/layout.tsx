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

  if (roleInfo.hotelStatus === "pending" || roleInfo.hotelStatus === "rejected") {
    const isRejected = roleInfo.hotelStatus === "rejected";
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-xl p-8 text-center space-y-4">
          <div className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center text-sm font-bold ${isRejected ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500"}`}>
            {isRejected ? "!" : "..."}
          </div>
          <h1 className="text-lg font-bold tracking-tight">
            {isRejected ? "Hotel application not approved" : "Hotel pending approval"}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {isRejected
              ? `Your request for ${roleInfo.hotelName || "your hotel"} was not approved. Please contact support for more details.`
              : `${roleInfo.hotelName || "Your hotel"} is currently under review. Once an admin verifies your business license and approves your account, your dashboard will open automatically.`}
          </p>
          <a
            href="/auth/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity"
          >
            Back to Sign In
          </a>
        </div>
      </div>
    );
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
