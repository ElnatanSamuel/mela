"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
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
  Clock,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("mela-sidebar-collapsed") === "true") {
        setCollapsed(true);
      }
    } catch {}
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("mela-sidebar-collapsed", String(next));
      } catch {}
      return next;
    });
  };

  const isCollapsed = collapsed && !mobileOpen;

  const isAdmin = role === "owner" || role === "manager";

  const { data: badges = {} } = useQuery<Record<string, number>>({
    queryKey: ["dashboard-badges"],
    queryFn: () => fetchJson("/api/dashboard/badges"),
    refetchInterval: 30_000,
  });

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
      show: isAdmin,
    },
    { name: "Tables", href: "/dashboard/tables", icon: QrCode, show: isAdmin },
    // v1.1+ features (commented out for launch; routes remain intact):
    // {
    //   name: "Inventory",
    //   href: "/dashboard/inventory",
    //   icon: Package,
    //   show: isAdmin,
    // },
    { name: "Staff", href: "/dashboard/employees", icon: Users, show: isAdmin },
    { name: "Shifts", href: "/dashboard/staff", icon: Clock, show: isAdmin },
    // { name: "Billing", href: "/dashboard/billing", icon: Wallet, show: isAdmin },
    // { name: "Promos", href: "/dashboard/promos", icon: Tag, show: isAdmin },
    // {
    //   name: "Complaints",
    //   href: "/dashboard/complaints",
    //   icon: AlertTriangle,
    //   show: isAdmin,
    //   badge: "complaints",
    // },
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
        className="md:hidden fixed top-3.5 left-4 z-40 p-2 rounded-xl bg-card border border-border text-foreground cursor-pointer"
      >
        <Menu className="w-5 h-5" />
      </button>
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="md:hidden fixed inset-0 bg-black/50 z-40"
        />
      )}
      <aside
        className={cn(
          mobileOpen ? "fixed inset-y-0 left-0 flex w-64" : "hidden",
          "md:static md:flex border-r border-border flex-col bg-card overflow-hidden z-50 transition-[width] duration-200",
          isCollapsed ? "md:w-16" : "md:w-64",
        )}
      >
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="md:hidden absolute top-4 right-4 p-1.5 rounded-xl text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      <div className="flex-1 flex flex-col min-h-0">
        <div
          className={cn(
            "flex items-center border-b border-border/70 shrink-0",
            isCollapsed ? "justify-center px-3 py-4" : "justify-between gap-3 px-4 py-4",
          )}
        >
          {!isCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-base font-semibold tracking-tight text-foreground truncate">
                Mela
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden md:flex p-1.5 rounded-lg border border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer shrink-0"
          >
            {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className={cn("space-y-1 flex-1 overflow-y-auto", isCollapsed ? "p-2.5" : "p-3")}>
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            const count = item.badge ? badges[item.badge] : 0;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={isCollapsed ? item.name : undefined}
                className={cn(
                  "relative flex items-center rounded-xl text-sm font-medium transition-colors",
                  isCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                  isActive
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                )}
              >
                <item.icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                />
                {!isCollapsed && <span className="truncate">{item.name}</span>}
                {count > 0 && !isCollapsed && (
                  <span className="ml-auto bg-red-500 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
                {count > 0 && isCollapsed && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border">
        {isOnBranch && !isCollapsed && (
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
                  router.push("/dashboard");
                  router.refresh();
                }}
                className="text-[9px] font-black uppercase tracking-widest text-blue-500 hover:text-blue-700 transition-colors shrink-0"
              >
                Back
              </button>
            </div>
          </div>
        )}
        <div className={cn("bg-muted border-b border-border", isCollapsed ? "p-3 flex justify-center" : "px-5 py-4")}>
          <div className="flex items-center gap-3">
            <div
              title={isCollapsed ? `${email || role} (${role})` : undefined}
              className="w-8 h-8 rounded-lg bg-muted-foreground/20 flex items-center justify-center shrink-0"
            >
              <User className="w-4 h-4 text-muted-foreground" />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">
                  {email || role}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                  {role}
                </span>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          title={isCollapsed ? "Sign Out" : undefined}
          onClick={async () => {
            await supabase.auth.signOut();
            router.push("/auth/login");
            router.refresh();
          }}
          className={cn(
            "w-full flex items-center text-xs font-bold uppercase tracking-widest text-destructive hover:text-destructive-foreground hover:bg-destructive transition-all group cursor-pointer",
            isCollapsed ? "justify-center py-4" : "gap-3 px-5 py-4",
          )}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && (
            <>
              Sign Out
              <ChevronRight className="w-3.5 h-3.5 ml-auto group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>
      </div>
    </aside>
    </>
  );
}
