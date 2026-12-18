"use client";

import React, { useState } from "react";
import { Building2, SlidersHorizontal, Receipt, Shield, Landmark } from "lucide-react";

type TabId = "general" | "operations" | "payments" | "receipts" | "security";

interface SettingsTabsProps {
  general: React.ReactNode;
  operations: React.ReactNode;
  payments: React.ReactNode;
  receipts: React.ReactNode;
  security: React.ReactNode;
}

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "general", label: "General", icon: Building2 },
  { id: "operations", label: "Operations", icon: SlidersHorizontal },
  { id: "payments", label: "Payment Options", icon: Landmark },
  { id: "receipts", label: "Receipts", icon: Receipt },
  { id: "security", label: "Security", icon: Shield },
];

export default function SettingsTabs({ general, operations, payments, receipts, security }: SettingsTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("general");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className={activeTab === "general" ? "block" : "hidden"}>{general}</div>
      <div className={activeTab === "operations" ? "block" : "hidden"}>{operations}</div>
      <div className={activeTab === "payments" ? "block" : "hidden"}>{payments}</div>
      <div className={activeTab === "receipts" ? "block" : "hidden"}>{receipts}</div>
      <div className={activeTab === "security" ? "block" : "hidden"}>{security}</div>
    </div>
  );
}
