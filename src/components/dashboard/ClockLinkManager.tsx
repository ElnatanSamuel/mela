"use client";

import React, { useState } from "react";
import { Copy, Check, Link2, Clock, ChefHat, Utensils } from "lucide-react";

interface ClockLinkManagerProps {
  hotelSlug: string;
  hotelName: string;
  clockToken: string;
  kitchenToken: string;
  waiterToken?: string;
}

export function ClockLinkManager({ clockToken, kitchenToken, waiterToken }: ClockLinkManagerProps) {
  const [copiedKey, setCopiedKey] = useState<"clock" | "kitchen" | "waiter" | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const links = [
    {
      key: "clock" as const,
      title: "Clock In Link",
      description: "Share with staff for clock in/out. Requires clock PIN.",
      url: `${origin}/auth/clock/${clockToken}`,
      icon: Clock,
    },
    {
      key: "kitchen" as const,
      title: "Kitchen Display Link",
      description: "Share with kitchen staff. Requires kitchen PIN.",
      url: `${origin}/kitchen/${kitchenToken}`,
      icon: ChefHat,
    },
    {
      key: "waiter" as const,
      title: "Waiter Link",
      description: "Share with waiters. Requires kitchen PIN and name.",
      url: `${origin}/waiter/${waiterToken || kitchenToken}`,
      icon: Utensils,
    },
  ];

  const handleCopy = async (url: string, which: "clock" | "kitchen" | "waiter") => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
    setCopiedKey(which);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border">
        <div className="p-2 bg-muted rounded-lg">
          <Link2 className="w-4 h-4 text-foreground" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Staff &amp; Display Links</h3>
          <p className="text-xs text-muted-foreground">Private token links for staff devices</p>
        </div>
      </div>

      <div className="divide-y divide-border border border-border rounded-lg bg-muted/30">
        {links.map((item) => {
          const Icon = item.icon;
          const isCopied = copiedKey === item.key;
          return (
            <div key={item.key} className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold text-foreground">{item.title}</span>
                </div>
                <span className="text-[11px] text-muted-foreground hidden sm:inline">{item.description}</span>
              </div>
              <p className="text-[11px] text-muted-foreground sm:hidden">{item.description}</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 bg-background border border-border rounded-lg px-3 py-2">
                  <p className="text-xs font-mono text-foreground truncate">{item.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(item.url, item.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                    isCopied
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  }`}
                >
                  {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {isCopied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
