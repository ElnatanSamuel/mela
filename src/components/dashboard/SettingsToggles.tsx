"use client";

import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Loader2, Check, SlidersHorizontal } from "lucide-react";

interface HotelSettings {
  enableTableAssignment?: boolean;
  requireWaiterAccept?: boolean;
  [key: string]: any;
}

function Toggle({ label, description, value, onChange }: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex items-center justify-between gap-4 w-full p-3.5 bg-muted/50 border border-border rounded-lg hover:border-muted-foreground/30 transition-colors text-left"
    >
      <div>
        <p className="text-xs font-semibold text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
      <div
        className={`relative w-10 h-5.5 rounded-full shrink-0 transition-colors ${
          value ? "bg-primary" : "bg-muted-foreground/30"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform ${
            value ? "translate-x-4.5" : "translate-x-0"
          }`}
        />
      </div>
    </button>
  );
}

export default function SettingsToggles({ hotelId, settings }: { hotelId: string; settings: HotelSettings }) {
  const queryClient = useQueryClient();
  const [local, setLocal] = useState<HotelSettings>({
    enableTableAssignment: settings.enableTableAssignment || false,
    requireWaiterAccept: settings.requireWaiterAccept || false,
  });
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      const res = await fetch("/api/hotel-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(local),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hotel-settings"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
    onError: (err: Error) => {
      setErrorMsg(err.message || "Failed to save settings");
    },
  });

  return (
    <div className="bg-card border border-border rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border">
        <div className="p-2 bg-muted rounded-lg">
          <SlidersHorizontal className="w-4 h-4 text-foreground" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Order Flow</h3>
          <p className="text-xs text-muted-foreground">Control how table orders reach the kitchen</p>
        </div>
      </div>

      <div className="space-y-2.5">
        <Toggle
          label="Table-Waiter Assignment"
          description="Assign waiters to specific tables so they only see orders from their tables."
          value={local.enableTableAssignment || false}
          onChange={(v) => setLocal({ ...local, enableTableAssignment: v })}
        />

        <Toggle
          label="Waiter Must Accept Orders"
          description="Orders wait for a waiter to accept before going to the kitchen."
          value={local.requireWaiterAccept || false}
          onChange={(v) => setLocal({ ...local, requireWaiterAccept: v })}
        />
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-destructive">{errorMsg}</p>
      )}

      <button
        type="button"
        onClick={() => saveMutation.mutate()}
        disabled={saveMutation.isPending}
        className="w-full py-3 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
        {saved ? "Saved" : "Save Flow Settings"}
      </button>
    </div>
  );
}
