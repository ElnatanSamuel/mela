"use client";

import React from "react";
import Link from "next/link";
import {
  ClipboardList,
  UtensilsCrossed,
  Users,
  Clock,
  QrCode,
} from "lucide-react";

interface QuickActionsProps {
  role: string;
}

const actions = [
  { label: "Orders", href: "/dashboard/orders", icon: ClipboardList },
  { label: "Menu", href: "/dashboard/menu", icon: UtensilsCrossed },
  { label: "Tables", href: "/dashboard/tables", icon: QrCode },
  { label: "Staff", href: "/dashboard/employees", icon: Users },
  { label: "Shifts", href: "/dashboard/staff", icon: Clock },
];

const adminOnly = ["Tables", "Staff", "Shifts"];

export default function QuickActions({ role }: QuickActionsProps) {
  const isAdmin = role === "owner" || role === "manager";
  const visible = actions.filter((a) => isAdmin || !adminOnly.includes(a.label));

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-foreground">Quick Access</h3>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {visible.map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border hover:bg-muted/60 hover:border-primary/30 transition-colors group"
          >
            <action.icon className="w-4 h-4 text-primary group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium text-foreground">{action.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
