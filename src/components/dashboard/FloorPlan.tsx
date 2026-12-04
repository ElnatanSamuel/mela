"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { LayoutGrid, List, Circle, Users, Loader2, RotateCcw } from "lucide-react";

interface Table {
  id: string;
  tableNumber: string;
  status: "free" | "occupied" | "cleaning";
  capacity: number;
  sectionId: string | null;
  statusChangedAt: string | null;
}

interface Section {
  id: string;
  name: string;
}

function formatTimeSince(dateStr: string | null): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export default function FloorPlan() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const queryClient = useQueryClient();

  const { data: tables = [] } = useQuery<Table[]>({
    queryKey: ["tables"],
    queryFn: () => fetchJson("/api/tables"),
  });

  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["table-sections"],
    queryFn: () => fetchJson("/api/table-sections"),
  });

  const markFreeMutation = useMutation({
    mutationFn: async (tableId: string) => {
      const res = await fetch(`/api/tables/${tableId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "free" }),
      });
      if (!res.ok) throw new Error("Failed to mark table free");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel("tables-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tables" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["tables"] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const statusColor = (status: string) => {
    switch (status) {
      case "free": return "bg-green-500/10 border-green-500/20 text-green-700 dark:text-green-400";
      case "occupied": return "bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-400";
      case "cleaning": return "bg-yellow-500/10 border-yellow-500/20 text-yellow-700 dark:text-yellow-400";
      default: return "bg-muted border-border text-muted-foreground";
    }
  };

  const groupedBySection = sections.map((section) => ({
    ...section,
    tables: tables.filter((t) => t.sectionId === section.id),
  }));

  const unassignedTables = tables.filter((t) => !t.sectionId);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
          Floor Plan
        </h3>
        <div className="flex gap-1 bg-muted rounded-[6px] p-1">
          <button
            onClick={() => setView("grid")}
            className={cn(
              "p-2 rounded-[4px] transition-all",
              view === "grid" ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView("list")}
            className={cn(
              "p-2 rounded-[4px] transition-all",
              view === "list" ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tables.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-border rounded-[6px]">
          <LayoutGrid className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">No tables yet</p>
        </div>
      ) : view === "grid" ? (
        <div className="space-y-8">
          {groupedBySection.map((section) => (
            <div key={section.id}>
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4">
                {section.name}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {section.tables.map((table) => (
                  <div
                    key={table.id}
                    className={cn(
                      "border-2 rounded-[8px] p-4 flex flex-col items-center justify-center gap-2 transition-all",
                      statusColor(table.status),
                    )}
                  >
                    <span className="text-lg font-black">{table.tableNumber}</span>
                    <div className="flex items-center gap-1 text-[9px] font-medium">
                      <Circle className={cn(
                        "w-2 h-2 fill-current",
                        table.status === "free" ? "text-green-500" :
                        table.status === "occupied" ? "text-red-500" : "text-yellow-500",
                      )} />
                      {table.status}
                    </div>
                    {table.status === "cleaning" && table.statusChangedAt && (
                      <span className="text-[8px] text-yellow-600 font-medium">
                        {formatTimeSince(table.statusChangedAt)}
                      </span>
                    )}
                    <div className="flex items-center gap-1 text-[9px] text-muted-foreground">
                      <Users className="w-3 h-3" />
                      {table.capacity}
                    </div>
                    {table.status === "cleaning" && (
                      <button
                        onClick={() => markFreeMutation.mutate(table.id)}
                        disabled={markFreeMutation.isPending}
                        className="mt-1 flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider bg-yellow-200 hover:bg-yellow-300 text-yellow-800 px-2 py-1 rounded transition-colors disabled:opacity-50"
                      >
                        {markFreeMutation.isPending ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-2.5 h-2.5" />
                        )}
                        Mark Free
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {unassignedTables.length > 0 && (
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4">
                Unassigned
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {unassignedTables.map((table) => (
                  <div
                    key={table.id}
                    className={cn(
                      "border-2 border-dashed rounded-[8px] p-4 flex flex-col items-center justify-center gap-2 transition-all",
                      statusColor(table.status),
                    )}
                  >
                    <span className="text-lg font-black">{table.tableNumber}</span>
                    <span className="text-[9px] font-medium capitalize">{table.status}</span>
                    {table.status === "cleaning" && (
                      <button
                        onClick={() => markFreeMutation.mutate(table.id)}
                        disabled={markFreeMutation.isPending}
                        className="mt-1 flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider bg-yellow-200 hover:bg-yellow-300 text-yellow-800 px-2 py-1 rounded transition-colors disabled:opacity-50"
                      >
                        {markFreeMutation.isPending ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-2.5 h-2.5" />
                        )}
                        Mark Free
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-[6px] overflow-hidden">
          {tables.map((table, idx) => (
            <div
              key={table.id}
              className={cn(
                "flex items-center justify-between px-6 py-4",
                idx !== tables.length - 1 && "border-b border-border",
              )}
            >
              <div className="flex items-center gap-4">
                <span className="text-sm font-black text-foreground">
                  {table.tableNumber}
                </span>
                <span className="text-[10px] text-muted-foreground font-medium">
                  Cap. {table.capacity}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {table.status === "cleaning" && table.statusChangedAt && (
                  <span className="text-[9px] text-yellow-600 font-medium">
                    {formatTimeSince(table.statusChangedAt)}
                  </span>
                )}
                <span className={cn(
                  "text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                  statusColor(table.status),
                )}>
                  {table.status}
                </span>
                {table.status === "cleaning" && (
                  <button
                    onClick={() => markFreeMutation.mutate(table.id)}
                    disabled={markFreeMutation.isPending}
                    className="text-[9px] font-bold uppercase tracking-wider bg-yellow-500/15 hover:bg-yellow-500/25 text-yellow-700 dark:text-yellow-400 border border-yellow-500/20 px-2 py-1 rounded transition-colors disabled:opacity-50"
                  >
                    {markFreeMutation.isPending ? "..." : "Free"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
