"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { fetchJson } from "@/lib/fetch-json";
import {
  LayoutDashboard,
  UtensilsCrossed,
  Menu,
  X,
  ClipboardList,
  QrCode,
  Package,
  Users,
  Tag,
  AlertTriangle,
  Settings,
  LogOut,
  ChevronRight,
  User,
  ChefHat,
  CreditCard,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

interface DashboardSidebarProps {
  role: string;
  email?: string;
  isOnBranch?: boolean;
  branchName?: string;
}

export default function DashboardSidebar({
  role,
  email,
  isOnBranch,
  branchName,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [badges, setBadges] = useState<Record<string, number>>({});
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = role === "owner" || role === "manager";

  useEffect(() => {
    const fetchBadges = () => {
      fetchJson("/api/dashboard/badges")
        .then((d) => setBadges(d))
        .catch(() => {});
    };

    fetchBadges();
    const interval = setInterval(fetchBadges, 30_000); // every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const navigation = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      show: isAdmin,
    },
    {
      name: "Orders",
      href: "/dashboard/orders",
      icon: ClipboardList,
      show: true,
      badge: "orders",
    },
    {
      name: "Kitchen",
      href: "/dashboard/kitchen",
      icon: ChefHat,
      show: isAdmin,
    },
    {
      name: "Menu",
      href: "/dashboard/menu",
      icon: UtensilsCrossed,
      show: true,
    },
    { name: "Tables", href: "/dashboard/tables", icon: QrCode, show: isAdmin },
    {
      name: "Inventory",
      href: "/dashboard/inventory",
      icon: Package,
      show: isAdmin,
    },
    { name: "Staff", href: "/dashboard/staff", icon: Users, show: isAdmin },
    { name: "Promos", href: "/dashboard/promos", icon: Tag, show: isAdmin },
    {
      name: "Complaints",
      href: "/dashboard/complaints",
      icon: AlertTriangle,
      show: isAdmin,
      badge: "complaints",
    },
    {
      name: "Branches",
      href: "/dashboard/branches",
      icon: Building2,
      show: isAdmin,
    },
    {
      name: "Subscription",
      href: "/dashboard/subscription",
      icon: CreditCard,
      show: isAdmin,
    },
    {
      name: "Settings",
      href: "/dashboard/settings",
      icon: Settings,
      show: isAdmin,
    },
  ].filter((item) => item.show);

  return (
    <>
      <button
        type="button"
        aria-label="Open navigation menu"
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-3.5 left-4 z-40 p-2 rounded-[6px] bg-card border border-border text-foreground cursor-pointer"
      >
        <Menu className="w-5 h-5" />
      </button>
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="md:hidden fixed inset-0 bg-black/50 z-40"
        />
      )}
      <aside className={`${mobileOpen ? "fixed inset-y-0 left-0 flex" : "hidden"} md:static md:flex w-56 border-r border-border flex-col bg-card z-50`}>
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="md:hidden absolute top-4 right-4 p-1.5 rounded-[6px] text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      <div className="p-6 flex-1 flex flex-col">
        <div className="flex items-center gap-2 mb-10">
          <span className="text-xl font-black tracking-tighter uppercase text-foreground">
            Mela
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground border border-border px-1.5 py-0.5 rounded-[4px]">
            Hotel
          </span>
        </div>

        <nav className="space-y-1 flex-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            const count = item.badge ? badges[item.badge] : 0;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-[6px] text-sm font-bold transition-all duration-200",
                  isActive
                    ? "bg-orange-500/10 text-orange-500"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                )}
              >
                <item.icon
                  className={cn(
                    "w-4 h-4",
                    isActive ? "text-orange-500" : "text-muted-foreground",
                  )}
                />
                {item.name}
                {count > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border">
        {isOnBranch && (
          <div className="px-5 py-3 bg-blue-500/5 border-b border-blue-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-500 truncate">
                  {branchName}
                </span>
              </div>
              <button
                onClick={async () => {
                  await fetch("/api/branch/switch", { method: "DELETE" });
                  window.location.href = "/dashboard";
                }}
                className="text-[9px] font-black uppercase tracking-widest text-blue-500 hover:text-blue-700 transition-colors shrink-0"
              >
                Back
              </button>
            </div>
          </div>
        )}
        <div className="px-5 py-4 bg-muted/50 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[4px] bg-muted border border-border flex items-center justify-center">
              <User className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">
                {email || role}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                {role}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut();
            router.push("/auth/login");
            router.refresh();
          }}
          className="w-full flex items-center gap-3 px-5 py-4 text-xs font-bold uppercase tracking-widest text-destructive hover:text-white hover:bg-destructive transition-all group"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
          <ChevronRight className="w-3.5 h-3.5 ml-auto group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </aside>
    </>
  );
}
