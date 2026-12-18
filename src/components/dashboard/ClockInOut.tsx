"use client";

import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { Clock, LogIn, LogOut, Loader2, Search, User, CheckCircle2, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface StaffMember {
  id?: string;
  userId: string;
  name?: string | null;
  role: string;
}

export default function ClockInOut() {
  const [identifier, setIdentifier] = useState("");
  const [result, setResult] = useState<{ success: boolean; message: string; role?: string; action?: string } | null>(null);

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ["staff-list"],
    queryFn: () => fetchJson("/api/staff/clock-by-name"),
  });

  const clockMutation = useMutation({
    mutationFn: async ({ action, identifier }: { action: "in" | "out"; identifier: string }) => {
      const res = await fetch("/api/staff/clock-by-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, identifier }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return { ...data, action };
    },
    onSuccess: (data) => {
      setResult({ success: true, message: `Clocked ${data.action === "in" ? "in" : "out"} successfully`, role: data.role, action: data.action });
      setIdentifier("");
      setTimeout(() => setResult(null), 4000);
    },
    onError: (err: Error) => {
      setResult({ success: false, message: err.message });
      setTimeout(() => setResult(null), 3000);
    },
  });

  const handleClock = (action: "in" | "out") => {
    if (!identifier.trim()) return;
    clockMutation.mutate({ action, identifier: identifier.trim() });
  };

  return (
    <div className="max-w-lg mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">Clock In / Out</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Enter your name or email</p>
      </div>

      {/* Search Input */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border">
          <div className="p-2 bg-muted rounded-lg">
            <Clock className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Staff Terminal</h3>
            <p className="text-xs text-muted-foreground">Type your name or pick from the list below</p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Type your name or email..."
            className="w-full bg-background border border-border rounded-lg py-2.5 pl-10 pr-4 text-sm font-medium focus:outline-none focus:border-primary text-foreground placeholder:text-muted-foreground"
            onKeyDown={(e) => {
              if (e.key === "Enter" && identifier.trim()) handleClock("in");
            }}
          />
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleClock("in")}
            disabled={!identifier.trim() || clockMutation.isPending}
            className="py-3 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {clockMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            Clock In
          </button>
          <button
            type="button"
            onClick={() => handleClock("out")}
            disabled={!identifier.trim() || clockMutation.isPending}
            className="py-3 bg-muted border border-border text-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-muted/80 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {clockMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
            Clock Out
          </button>
        </div>

        {/* Result Message */}
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
                result.success
                  ? "bg-primary/10 text-primary border-primary/20"
                  : "bg-destructive/10 text-destructive border-destructive/20"
              }`}
            >
              {result.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Clock className="w-4 h-4 shrink-0" />}
              {result.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Staff List */}
      {staff.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-border">
            <div className="p-2 bg-muted rounded-lg">
              <Users className="w-4 h-4 text-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Staff Members</h3>
              <p className="text-xs text-muted-foreground">Tap to select</p>
            </div>
          </div>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {staff.map((s) => (
              <button
                key={s.userId}
                type="button"
                onClick={() => setIdentifier(s.userId)}
                className="w-full flex items-center gap-3 p-3 border border-border rounded-lg hover:border-primary/60 hover:bg-muted/40 transition-colors text-left"
              >
                <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{s.name || `${s.userId.slice(0, 8)}...`}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">{s.role}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
