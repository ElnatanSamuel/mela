import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { broadcastNotifications } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import {
  Bell,
  Send,
  ShieldAlert,
  Info,
  ToggleLeft,
  ToggleRight,
  Clock,
  Calendar,
} from "lucide-react";
import { toggleBroadcast } from "@/lib/actions";
import { NotificationForm } from "@/components/admin/NotificationForm";
import { AdminPill } from "@/components/admin/AdminTable";
import { formatDistanceToNow } from "date-fns";

export default async function NotificationCenterPage() {
  const broadcasts = await db
    .select()
    .from(broadcastNotifications)
    .orderBy(desc(broadcastNotifications.createdAt));

  return (
    <div className="max-w-6xl space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Notifications
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Send and manage announcements across all hotel dashboards
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Send className="w-4 h-4 text-foreground" />
              <h3 className="text-sm font-semibold text-foreground">
                New Announcement
              </h3>
            </div>
            <NotificationForm />
          </div>

          <div className="p-4 bg-muted/50 border border-border rounded-xl flex items-start gap-3">
            <Info className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground">
              Active announcements appear immediately on all hotel dashboards until expired or toggled off.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-foreground">
              History
            </h3>
            <span className="text-xs text-muted-foreground">
              {broadcasts.length} total
            </span>
          </div>

          <div className="space-y-3">
            {broadcasts.map((b) => (
              <div
                key={b.id}
                className={`bg-card border border-border rounded-xl p-5 shadow-xs flex items-start justify-between gap-4 transition-opacity ${
                  !b.isActive ? "opacity-60" : ""
                }`}
              >
                <div className="flex gap-3.5 items-start min-w-0">
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      b.type === "alert"
                        ? "bg-destructive/10"
                        : b.type === "maintenance"
                          ? "bg-muted"
                          : "bg-primary/10"
                    }`}
                  >
                    {b.type === "alert" ? (
                      <ShieldAlert className="w-4 h-4 text-destructive" />
                    ) : b.type === "maintenance" ? (
                      <Clock className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <Info className="w-4 h-4 text-primary" />
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-foreground">
                        {b.title}
                      </h4>
                      <AdminPill
                        variant={
                          b.type === "alert"
                            ? "red"
                            : b.type === "maintenance"
                              ? "amber"
                              : "blue"
                        }
                      >
                        {b.type === "alert" ? "Alert" : b.type === "maintenance" ? "Maintenance" : "Info"}
                      </AdminPill>
                      {b.isActive && (
                        <AdminPill variant="green">Active</AdminPill>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed max-w-md">
                      {b.message}
                    </p>
                    <div className="flex items-center gap-4 pt-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDistanceToNow(new Date(b.createdAt), { addSuffix: true })}
                      </span>
                      {b.expiresAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Expires {new Date(b.expiresAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <form
                  action={async () => {
                    "use server";
                    await toggleBroadcast(b.id, !b.isActive);
                  }}
                >
                  <button
                    type="submit"
                    title={b.isActive ? "Deactivate" : "Activate"}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      b.isActive
                        ? "text-foreground hover:bg-muted"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {b.isActive ? (
                      <ToggleRight className="w-6 h-6 text-primary" />
                    ) : (
                      <ToggleLeft className="w-6 h-6" />
                    )}
                  </button>
                </form>
              </div>
            ))}

            {broadcasts.length === 0 && (
              <div className="p-12 bg-muted/40 border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-center">
                <Bell className="w-8 h-8 text-muted-foreground/40 mb-2" />
                <p className="text-xs font-medium text-muted-foreground">
                  No announcements yet
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
