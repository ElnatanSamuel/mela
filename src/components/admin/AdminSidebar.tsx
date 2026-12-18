"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { fetchJson } from "@/lib/fetch-json";
import {
  BarChart3,
  Building2,
  Settings,
  LogOut,
  CreditCard,
  Activity,
  History,
  ShoppingBag,
  Bell,
  Download,
  User,
  ChevronRight,
  Clock,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Inbox,
  Receipt,
} from "lucide-react";
import { TonaLogo } from "@/components/TonaLogo";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

const navItems = [
  {
    group: "Platform",
    items: [
      { href: "/admin", label: "Dashboard", icon: BarChart3, exact: true },
      { href: "/admin/hotels", label: "Hotels", icon: Building2 },
      { href: "/admin/requests", label: "Hotel Requests", icon: Inbox },
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
    ],
  },
  {
    group: "Management",
    items: [
      { href: "/admin/users", label: "Users", icon: User },
      { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
      { href: "/admin/subscription-requests", label: "Sub Requests", icon: Receipt },
      { href: "/admin/notifications", label: "Notifications", icon: Bell },
      { href: "/admin/health", label: "Health", icon: Activity },
      { href: "/admin/logs", label: "Logs", icon: History },
    ],
  },
  {
    group: "Configuration",
    items: [
      { href: "/admin/export", label: "Export", icon: Download },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

interface AdminSidebarProps {
  email?: string;
}

export default function AdminSidebar({ email }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingSubCount, setPendingSubCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("tona-admin-sidebar-collapsed") === "true") {
        setCollapsed(true);
      }
    } catch {}
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tona-admin-sidebar-collapsed", String(next));
      } catch {}
      return next;
    });
  };

  const isCollapsed = collapsed && !mobileOpen;

  useEffect(() => {
    const loadPending = () => {
      fetchJson("/api/hotels")
        .then((data) => {
          const pending = data.filter((h: any) => h.status === "pending").length;
          setPendingCount(pending);
        })
        .catch(() => {});
    };
    loadPending();
    window.addEventListener("tona-hotels-updated", loadPending);
    return () => window.removeEventListener("tona-hotels-updated", loadPending);
  }, [pathname]);

  useEffect(() => {
    const loadPendingSubs = () => {
      fetchJson("/api/admin/subscription-requests")
        .then((data) => {
          if (Array.isArray(data)) {
            setPendingSubCount(data.filter((r: any) => r.status === "pending").length);
          }
        })
        .catch(() => {});
    };
    loadPendingSubs();
    window.addEventListener("tona-subscriptions-updated", loadPendingSubs);
    return () => window.removeEventListener("tona-subscriptions-updated", loadPendingSubs);
  }, [pathname]);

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
              <TonaLogo className="w-7 h-7 text-foreground shrink-0" />
              <span className="text-base font-semibold tracking-tight text-foreground truncate">
                Tona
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

        <nav className={cn("flex-1 overflow-y-auto", isCollapsed ? "p-2.5 space-y-3" : "p-3 space-y-5")}>
          {navItems.map((group, groupIdx) => (
            <div key={group.group} className={cn(groupIdx > 0 && "pt-3 border-t border-border/50")}>
              {!isCollapsed && (
                <h4 className="text-[11px] font-medium text-muted-foreground/70 mb-1.5 px-3">
                  {group.group}
                </h4>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={isCollapsed ? item.label : undefined}
                      className={cn(
                        "relative flex items-center rounded-xl text-sm font-medium transition-colors",
                        isCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                        isActive
                          ? "bg-primary/15 text-primary"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                      )}
                    >
                      <item.icon className={cn("w-4 h-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                      {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {item.label === "Hotel Requests" && pendingCount > 0 && !isCollapsed && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-[10px] font-semibold">
                          {pendingCount}
                        </span>
                      )}
                      {item.label === "Hotel Requests" && pendingCount > 0 && isCollapsed && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
                      )}
                      {item.label === "Sub Requests" && pendingSubCount > 0 && !isCollapsed && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-[10px] font-semibold">
                          {pendingSubCount}
                        </span>
                      )}
                      {item.label === "Sub Requests" && pendingSubCount > 0 && isCollapsed && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-border">
        <div className={cn("bg-muted border-b border-border", isCollapsed ? "p-3 flex justify-center" : "px-5 py-4")}>
          <div className="flex items-center gap-3">
            <div
              title={isCollapsed ? email || "Admin" : undefined}
              className="w-8 h-8 rounded-lg bg-muted-foreground/20 flex items-center justify-center shrink-0"
            >
              <User className="w-4 h-4 text-muted-foreground" />
            </div>
            {!isCollapsed && (
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">
                {email || "Admin"}
              </span>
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
