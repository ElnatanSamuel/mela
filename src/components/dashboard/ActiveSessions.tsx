"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Monitor, Smartphone, Trash2, Loader2, Shield } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Session {
  id: string;
  deviceInfo: string;
  ipAddress: string | null;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
}

export default function ActiveSessions() {
  const queryClient = useQueryClient();
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  const { data: sessions = [], isLoading } = useQuery<Session[]>({
    queryKey: ["sessions"],
    queryFn: async () => {
      const res = await fetch("/api/auth/sessions");
      return res.json();
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/auth/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to revoke session");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  const getDeviceIcon = (device: string) => {
    if (device?.includes("Mobile") || device?.includes("Android")) return Smartphone;
    return Monitor;
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border">
        <div className="p-2 bg-muted rounded-lg">
          <Shield className="w-4 h-4 text-foreground" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Active Sessions</h3>
          <p className="text-xs text-muted-foreground">Devices currently signed in</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-14 bg-muted animate-pulse rounded-lg border border-border" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-border rounded-lg">
          <Shield className="w-5 h-5 text-muted-foreground/40 mx-auto mb-2" />
          <p className="text-xs font-medium text-muted-foreground">No active sessions found</p>
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-lg bg-muted/30">
          {sessions.map((session) => {
            const DeviceIcon = getDeviceIcon(session.deviceInfo);
            return (
              <div key={session.id} className="flex items-center justify-between gap-3 p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 bg-background border border-border rounded-lg flex items-center justify-center shrink-0">
                    <DeviceIcon className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{session.deviceInfo}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {session.ipAddress || "Unknown IP"} · Last active {formatDistanceToNow(new Date(session.lastActiveAt))} ago
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => revokeMutation.mutate(session.id)}
                  disabled={revokeMutation.isPending}
                  className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors disabled:opacity-50 shrink-0"
                  title="Revoke session"
                >
                  {revokeMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
