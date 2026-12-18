"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { cn, formatCurrency } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import {
  Plus,
  QrCode,
  ExternalLink,
  Download,
  Loader2,
  Edit2,
  Trash2,
  User,
  X,
  Search,
  Users,
  LayoutGrid,
  List,
  Layers,
  Upload,
  CheckCircle2,
  Copy,
  Check,
  Clock,
  Receipt,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import ActionMenu from "@/components/ui/ActionMenu";
import BulkTableImport from "@/components/dashboard/BulkTableImport";
import { useToastStore } from "@/lib/toast-store";

type TableStatus = "free" | "occupied" | "cleaning";

interface ActiveOrderSummary {
  id: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
}

interface TableItem {
  id: string;
  tableNumber: string;
  capacity: number;
  status: TableStatus;
  sectionId: string | null;
  statusChangedAt: string | null;
  hotelSlug: string;
  activeOrderCount: number;
  activeOrderTotal: number;
  oldestOrderAt: string | null;
  activeOrders?: ActiveOrderSummary[];
}

interface Section {
  id: string;
  name: string;
  priority: number;
}

interface Assignment {
  id: string;
  userId: string;
  tableId: string;
}

interface StaffMember {
  userId: string;
  name: string;
  role: string;
}

const STATUS_META: Record<
  TableStatus,
  {
    label: string;
    dot: string;
  }
> = {
  free: {
    label: "Free",
    dot: "bg-primary",
  },
  occupied: {
    label: "Occupied",
    dot: "bg-red-500",
  },
  cleaning: {
    label: "Cleaning",
    dot: "bg-yellow-500",
  },
};

function formatDuration(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const mins = Math.max(
    0,
    Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000),
  );
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export default function TableManager({
  hotelId,
  settings,
}: {
  hotelId: string;
  settings?: Record<string, unknown>;
}) {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TableStatus>("all");
  const [sectionFilter, setSectionFilter] = useState<string>("all");
  const [view, setView] = useState<"grid" | "list">("grid");

  // Modals
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isSectionsOpen, setIsSectionsOpen] = useState(false);
  const [inspectedTableId, setInspectedTableId] = useState<string | null>(null);
  const [qrTable, setQrTable] = useState<TableItem | null>(null);
  const [copiedQrLink, setCopiedQrLink] = useState(false);

  // Add / Edit / Delete state
  const [addForm, setAddForm] = useState({
    tableNumber: "",
    capacity: 4,
    sectionId: "",
  });
  const [tableToEdit, setTableToEdit] = useState<TableItem | null>(null);
  const [editForm, setEditForm] = useState<{
    tableNumber: string;
    capacity: number;
    sectionId: string;
    status: TableStatus;
  }>({ tableNumber: "", capacity: 4, sectionId: "", status: "free" });
  const [tableToDelete, setTableToDelete] = useState<TableItem | null>(null);
  const [newSectionName, setNewSectionName] = useState("");

  const assignmentEnabled = settings?.enableTableAssignment === true;

  const { data: authInfo } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return null;
      return res.json();
    },
  });
  const isManager = ["owner", "manager", "platform_admin"].includes(
    authInfo?.role || "",
  );

  const { data: tables = [], isLoading } = useQuery<TableItem[]>({
    queryKey: ["tables"],
    queryFn: () => fetchJson("/api/tables"),
    refetchInterval: 15000,
  });

  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["table-sections"],
    queryFn: () => fetchJson("/api/table-sections"),
  });

  const { data: assignments = [] } = useQuery<Assignment[]>({
    queryKey: ["table-assignments"],
    queryFn: () => fetchJson("/api/table-assignments"),
    enabled: assignmentEnabled,
  });

  const { data: waiters = [] } = useQuery<StaffMember[]>({
    queryKey: ["hotel-waiters"],
    queryFn: () => fetchJson("/api/staff/clock-by-name"),
    enabled: assignmentEnabled,
  });

  // Live updates for table statuses & active orders
  useEffect(() => {
    const channel = supabase
      .channel(`tables-dashboard-${hotelId || "all"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tables" },
        () => queryClient.invalidateQueries({ queryKey: ["tables"] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => queryClient.invalidateQueries({ queryKey: ["tables"] }),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId, queryClient]);

  const addTableMutation = useMutation({
    mutationFn: async (payload: {
      tableNumber: string;
      capacity: number;
      sectionId: string;
    }) => {
      const res = await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber: payload.tableNumber.trim(),
          capacity: payload.capacity,
          sectionId: payload.sectionId || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to add table");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      setAddForm({ tableNumber: "", capacity: 4, sectionId: "" });
      setIsAddOpen(false);
      addToast("Table added", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const updateTableMutation = useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id: string;
      tableNumber?: string;
      capacity?: number;
      sectionId?: string | null;
      status?: TableStatus;
    }) => {
      const res = await fetch(`/api/tables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to update table");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      setTableToEdit(null);
      addToast("Table updated", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const clearCleaningMutation = useMutation({
    mutationFn: async (cleaningIds: string[]) => {
      await Promise.all(
        cleaningIds.map((id) =>
          fetch(`/api/tables/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "free" }),
          }),
        ),
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      addToast("Cleaning tables marked free", "success");
    },
    onError: () => addToast("Failed to update cleaning tables", "error"),
  });

  const deleteTableMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/tables/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Delete failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      setTableToDelete(null);
      setInspectedTableId(null);
      addToast("Table deleted", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const assignMutation = useMutation({
    mutationFn: async ({
      tableId,
      userId,
    }: {
      tableId: string;
      userId: string;
    }) => {
      const res = await fetch("/api/table-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableId, userId }),
      });
      if (!res.ok) throw new Error("Failed to assign waiter");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["table-assignments"] });
      addToast("Waiter assigned", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const unassignMutation = useMutation({
    mutationFn: async (tableId: string) => {
      const res = await fetch(`/api/table-assignments?tableId=${tableId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to unassign waiter");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["table-assignments"] });
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const addSectionMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch("/api/table-sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), priority: sections.length }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to add section");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["table-sections"] });
      setNewSectionName("");
      addToast("Section added", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/table-sections/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete section");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["table-sections"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      if (sectionFilter !== "all" && sectionFilter !== "unassigned") {
        setSectionFilter("all");
      }
      addToast("Section removed", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const sectionMap = useMemo(
    () => new Map(sections.map((s) => [s.id, s.name])),
    [sections],
  );
  const assignmentMap = useMemo(
    () => new Map(assignments.map((a) => [a.tableId, a.userId])),
    [assignments],
  );
  const waiterMap = useMemo(
    () => new Map(waiters.map((w) => [w.userId, w.name])),
    [waiters],
  );
  const waiterList = useMemo(
    () => waiters.filter((w) => w.role === "waiter"),
    [waiters],
  );

  const inspectedTable = useMemo(
    () => tables.find((t) => t.id === inspectedTableId) ?? null,
    [tables, inspectedTableId],
  );

  // Summary metrics
  const stats = useMemo(() => {
    let free = 0;
    let occupied = 0;
    let cleaning = 0;
    let totalSeats = 0;
    let occupiedSeats = 0;
    let openTabTotal = 0;
    let activeOrders = 0;
    const cleaningIds: string[] = [];

    for (const t of tables) {
      const seats = t.capacity || 0;
      totalSeats += seats;
      openTabTotal += t.activeOrderTotal || 0;
      activeOrders += t.activeOrderCount || 0;
      if (t.status === "occupied") {
        occupied++;
        occupiedSeats += seats;
      } else if (t.status === "cleaning") {
        cleaning++;
        cleaningIds.push(t.id);
      } else {
        free++;
      }
    }

    const occupancyPct =
      tables.length > 0 ? Math.round((occupied / tables.length) * 100) : 0;

    return {
      total: tables.length,
      free,
      occupied,
      cleaning,
      cleaningIds,
      totalSeats,
      occupiedSeats,
      occupancyPct,
      openTabTotal,
      activeOrders,
    };
  }, [tables]);

  const filteredTables = useMemo(() => {
    return tables
      .filter((t) => {
        if (
          search &&
          !t.tableNumber.toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        if (statusFilter !== "all" && t.status !== statusFilter) {
          return false;
        }
        if (sectionFilter === "unassigned" && t.sectionId) {
          return false;
        }
        if (
          sectionFilter !== "all" &&
          sectionFilter !== "unassigned" &&
          t.sectionId !== sectionFilter
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }),
      );
  }, [tables, search, statusFilter, sectionFilter]);

  const groupedSections = useMemo(() => {
    if (sectionFilter !== "all" || sections.length === 0) {
      return [{ id: "flat", name: "", tables: filteredTables }];
    }
    const groups = sections
      .map((s) => ({
        id: s.id,
        name: s.name,
        tables: filteredTables.filter((t) => t.sectionId === s.id),
      }))
      .filter((g) => g.tables.length > 0);

    const unassigned = filteredTables.filter((t) => !t.sectionId);
    if (unassigned.length > 0) {
      groups.push({ id: "unassigned", name: "Unassigned", tables: unassigned });
    }
    return groups;
  }, [filteredTables, sections, sectionFilter]);

  const hasUnassigned = useMemo(
    () => tables.some((t) => !t.sectionId),
    [tables],
  );

  function openEdit(table: TableItem) {
    setTableToEdit(table);
    setEditForm({
      tableNumber: table.tableNumber,
      capacity: table.capacity || 4,
      sectionId: table.sectionId || "",
      status: table.status || "free",
    });
  }

  function renderStatusActions(table: TableItem) {
    const actions = [
      {
        label: "Edit Table",
        icon: <Edit2 className="w-3.5 h-3.5" />,
        onClick: () => openEdit(table),
      },
      {
        label: "QR Code",
        icon: <QrCode className="w-3.5 h-3.5" />,
        onClick: () => {
          setQrTable(table);
          setCopiedQrLink(false);
        },
      },
      {
        label: "Open Guest Page",
        icon: <ExternalLink className="w-3.5 h-3.5" />,
        onClick: () =>
          window.open(`/guest/${table.hotelSlug}/${table.id}`, "_blank"),
      },
    ];

    if (isManager && table.status !== "free") {
      actions.push({
        label: "Mark Free",
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        onClick: () =>
          updateTableMutation.mutate({ id: table.id, status: "free" }),
      });
    }
    if (isManager && table.status !== "cleaning") {
      actions.push({
        label: "Mark Cleaning",
        icon: <Clock className="w-3.5 h-3.5" />,
        onClick: () =>
          updateTableMutation.mutate({ id: table.id, status: "cleaning" }),
      });
    }
    if (isManager) {
      actions.push({
        label: "Delete",
        icon: <Trash2 className="w-3.5 h-3.5" />,
        onClick: () => setTableToDelete(table),
        danger: true,
      } as (typeof actions)[number] & { danger: boolean });
    }

    return actions;
  }

  function renderWaiterControl(table: TableItem, compact = false) {
    if (!assignmentEnabled) return null;
    const assignedId = assignmentMap.get(table.id);
    const assignedName = assignedId
      ? waiterMap.get(assignedId) || assignedId.slice(0, 8)
      : null;

    if (assignedName) {
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1.5 px-2 py-1 bg-primary/10 border border-primary/20 rounded text-[11px] font-medium text-primary max-w-full"
        >
          <User className="w-3 h-3 shrink-0" />
          <span className="truncate">{assignedName}</span>
          {isManager && (
            <button
              type="button"
              aria-label="Unassign waiter"
              onClick={() => unassignMutation.mutate(table.id)}
              className="hover:bg-primary/20 rounded p-0.5 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      );
    }

    if (!isManager) {
      return (
        <span className="text-[11px] text-muted-foreground">Unassigned</span>
      );
    }

    return (
      <select
        aria-label="Assign waiter"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          if (e.target.value) {
            assignMutation.mutate({
              tableId: table.id,
              userId: e.target.value,
            });
            e.target.value = "";
          }
        }}
        className={cn(
          "bg-muted/60 border border-dashed border-border rounded text-[11px] font-medium text-muted-foreground focus:outline-none focus:border-foreground cursor-pointer",
          compact ? "px-2 py-1" : "w-full px-2.5 py-1.5",
        )}
      >
        <option value="">Assign waiter...</option>
        {waiterList.map((w) => (
          <option key={w.userId} value={w.userId}>
            {w.name || w.userId.slice(0, 8)}
          </option>
        ))}
      </select>
    );
  }

  function renderTableCard(table: TableItem) {
    const meta = STATUS_META[table.status] || STATUS_META.free;
    const duration = formatDuration(
      table.status !== "free"
        ? table.oldestOrderAt || table.statusChangedAt
        : null,
    );
    const sectionName = table.sectionId ? sectionMap.get(table.sectionId) : null;

    return (
      <div
        key={table.id}
        onClick={() => setInspectedTableId(table.id)}
        className="bg-card border border-border rounded-lg p-4 flex flex-col justify-between gap-3 hover:border-foreground/30 transition-colors cursor-pointer group"
      >
        {/* Header: Number + Status + Menu */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h4 className="text-base font-bold text-foreground tracking-tight truncate">
                {table.tableNumber}
              </h4>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground shrink-0">
                <span className={cn("w-2 h-2 rounded-full", meta.dot)} />
                {meta.label}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users className="w-3 h-3" />
                {table.capacity ?? 4}
              </span>
              {sectionName && (
                <>
                  <span className="text-border">•</span>
                  <span className="truncate">{sectionName}</span>
                </>
              )}
              {duration && (
                <>
                  <span className="text-border">•</span>
                  <span className="inline-flex items-center gap-1 tabular-nums font-mono text-[11px]">
                    <Clock className="w-3 h-3" />
                    {duration}
                  </span>
                </>
              )}
            </div>
          </div>

          <div onClick={(e) => e.stopPropagation()}>
            <ActionMenu actions={renderStatusActions(table)} />
          </div>
        </div>

        {/* Live Order / Ready State */}
        {table.activeOrderCount > 0 ? (
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-muted/50 border border-border text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
              <Receipt className="w-3.5 h-3.5" />
              {table.activeOrderCount}{" "}
              {table.activeOrderCount === 1 ? "order" : "orders"}
            </span>
            <span className="font-mono font-bold text-foreground tabular-nums">
              {formatCurrency(table.activeOrderTotal)}
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-muted-foreground">
            {table.status === "cleaning"
              ? "Needs clearing"
              : table.status === "occupied"
                ? "Seated · No open orders"
                : "Ready for guests"}
          </div>
        )}

        {assignmentEnabled && <div>{renderWaiterControl(table)}</div>}

        {/* Compact Action Footer */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1.5 pt-2.5 border-t border-border/60"
        >
          {isManager && table.status !== "free" ? (
            <button
              type="button"
              onClick={() =>
                updateTableMutation.mutate({ id: table.id, status: "free" })
              }
              disabled={updateTableMutation.isPending}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-muted/60 hover:bg-muted text-foreground border border-border text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Free
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                window.open(`/guest/${table.hotelSlug}/${table.id}`, "_blank")
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-muted/60 hover:bg-muted text-foreground border border-border text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setQrTable(table);
              setCopiedQrLink(false);
            }}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded bg-muted/60 hover:bg-muted text-foreground border border-border text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
            title="Show QR Code"
          >
            <QrCode className="w-3.5 h-3.5" />
            QR
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Tables
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Track live table status, seating sections, open tabs, and QR codes.
          </p>
        </div>

        {isManager && (
          <div className="flex flex-wrap items-center gap-2">
            {stats.cleaning > 0 && (
              <button
                type="button"
                onClick={() =>
                  clearCleaningMutation.mutate(stats.cleaningIds)
                }
                disabled={clearCleaningMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-yellow-500/30 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Clear Cleaning ({stats.cleaning})
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsSectionsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-bold uppercase tracking-wider text-foreground transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              Sections
            </button>
            <button
              type="button"
              onClick={() => setIsBulkOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-bold uppercase tracking-wider text-foreground transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Bulk Import
            </button>
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Table
            </button>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-card border border-border rounded-lg p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Occupancy
            </p>
            <span className="text-[11px] font-mono font-bold text-primary tabular-nums">
              {stats.occupancyPct}%
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-lg font-bold text-foreground tabular-nums">
              {stats.occupied}/{stats.total}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {stats.occupiedSeats}/{stats.totalSeats} seats
            </span>
          </div>
          <div className="w-full h-1 bg-muted rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${stats.occupancyPct}%` }}
            />
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary" />
            Free
          </p>
          <p className="text-lg font-bold text-foreground tabular-nums mt-1">
            {stats.free}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Ready to seat
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            Occupied
          </p>
          <p className="text-lg font-bold text-foreground tabular-nums mt-1">
            {stats.occupied}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Active guests
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-yellow-500" />
            Cleaning
          </p>
          <p className="text-lg font-bold text-foreground tabular-nums mt-1">
            {stats.cleaning}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Turning over
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-3.5 col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Open Tabs
          </p>
          <p className="text-lg font-bold text-foreground font-mono tabular-nums mt-1">
            {formatCurrency(stats.openTabTotal)}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
            {stats.activeOrders}{" "}
            {stats.activeOrders === 1 ? "active order" : "active orders"}
          </p>
        </div>
      </div>

      {/* Filter & View Toolbar */}
      {tables.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-3 space-y-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search tables..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-background border border-border rounded-lg py-1.5 pl-9 pr-3 text-xs focus:outline-none focus:border-foreground transition-colors text-foreground"
                />
              </div>

              {/* Status Filter */}
              <div className="inline-flex items-center bg-muted/60 border border-border rounded-lg p-0.5">
                {(
                  [
                    { id: "all", label: `All (${stats.total})` },
                    { id: "free", label: `Free (${stats.free})` },
                    { id: "occupied", label: `Occupied (${stats.occupied})` },
                    { id: "cleaning", label: `Cleaning (${stats.cleaning})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer",
                      statusFilter === tab.id
                        ? "bg-card text-foreground border border-border"
                        : "text-muted-foreground hover:text-foreground border border-transparent",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid / List Toggle */}
            <div className="inline-flex items-center bg-muted/60 border border-border rounded-lg p-0.5 self-end lg:self-auto">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setView("grid")}
                className={cn(
                  "p-1.5 rounded-md transition-colors cursor-pointer",
                  view === "grid"
                    ? "bg-card text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent",
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setView("list")}
                className={cn(
                  "p-1.5 rounded-md transition-colors cursor-pointer",
                  view === "list"
                    ? "bg-card text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent",
                )}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Section Pills */}
          {sections.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-border/60">
              <button
                type="button"
                onClick={() => setSectionFilter("all")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer",
                  sectionFilter === "all"
                    ? "bg-foreground text-background border-foreground"
                    : "bg-background text-muted-foreground border-border hover:text-foreground",
                )}
              >
                All Sections
              </button>
              {sections.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSectionFilter(s.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer",
                    sectionFilter === s.id
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border hover:text-foreground",
                  )}
                >
                  {s.name}
                </button>
              ))}
              {hasUnassigned && (
                <button
                  type="button"
                  onClick={() => setSectionFilter("unassigned")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer",
                    sectionFilter === "unassigned"
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border hover:text-foreground",
                  )}
                >
                  Unassigned
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="h-36 bg-card border border-border rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-border rounded-lg bg-card/40">
          <QrCode className="w-9 h-9 text-muted-foreground/40 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-foreground">
            {tables.length === 0
              ? "No tables added yet"
              : "No tables match your filters"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {tables.length === 0
              ? "Add a table or use Bulk Import to generate QR codes."
              : "Try clearing the search or status filter."}
          </p>
          {tables.length === 0 && isManager && (
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Table
            </button>
          )}
        </div>
      ) : view === "grid" ? (
        <div className="space-y-6">
          {groupedSections.map((group) => (
            <div key={group.id} className="space-y-3">
              {group.name && (
                <div className="flex items-center gap-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {group.name}
                  </h3>
                  <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                    ({group.tables.length})
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {group.tables.map((table) => renderTableCard(table))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto border border-border rounded-lg bg-card">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th className="py-2.5 px-4">Table</th>
                <th className="py-2.5 px-4">Section</th>
                <th className="py-2.5 px-4">Seats</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Open Tab</th>
                {assignmentEnabled && <th className="py-2.5 px-4">Waiter</th>}
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTables.map((table) => {
                const meta = STATUS_META[table.status] || STATUS_META.free;
                const duration = formatDuration(
                  table.status !== "free"
                    ? table.oldestOrderAt || table.statusChangedAt
                    : null,
                );
                const sectionName = table.sectionId
                  ? sectionMap.get(table.sectionId)
                  : null;

                return (
                  <tr
                    key={table.id}
                    onClick={() => setInspectedTableId(table.id)}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-bold text-foreground">
                      {table.tableNumber}
                    </td>
                    <td className="py-2.5 px-4 text-muted-foreground">
                      {sectionName || "—"}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-muted-foreground">
                      {table.capacity ?? 4}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <span
                            className={cn("w-2 h-2 rounded-full", meta.dot)}
                          />
                          {meta.label}
                        </span>
                        {duration && (
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {duration}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 tabular-nums">
                      {table.activeOrderCount > 0 ? (
                        <span className="font-mono font-bold text-foreground">
                          {formatCurrency(table.activeOrderTotal)}{" "}
                          <span className="font-sans font-normal text-muted-foreground">
                            ({table.activeOrderCount})
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    {assignmentEnabled && (
                      <td className="py-2.5 px-4">
                        {renderWaiterControl(table, true)}
                      </td>
                    )}
                    <td
                      className="py-2.5 px-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        {isManager && table.status !== "free" && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTableMutation.mutate({
                                id: table.id,
                                status: "free",
                              })
                            }
                            className="px-2 py-1 rounded bg-muted/60 hover:bg-muted text-foreground border border-border text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                          >
                            Free
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setQrTable(table);
                            setCopiedQrLink(false);
                          }}
                          className="p-1.5 rounded border border-border hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                          title="QR Code"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <ActionMenu actions={renderStatusActions(table)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Table Inspector Modal */}
      <Modal
        isOpen={!!inspectedTable}
        onClose={() => setInspectedTableId(null)}
        title={inspectedTable ? inspectedTable.tableNumber : "Table Details"}
        description={
          inspectedTable
            ? `${inspectedTable.capacity ?? 4} seats${
                inspectedTable.sectionId && sectionMap.get(inspectedTable.sectionId)
                  ? ` · ${sectionMap.get(inspectedTable.sectionId)}`
                  : ""
              }`
            : undefined
        }
      >
        {inspectedTable && (
          <div className="space-y-5">
            {/* Quick Status Switcher */}
            {isManager && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Table Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["free", "occupied", "cleaning"] as const).map((status) => {
                    const meta = STATUS_META[status];
                    const active = inspectedTable.status === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={updateTableMutation.isPending}
                        onClick={() =>
                          updateTableMutation.mutate({
                            id: inspectedTable.id,
                            status,
                          })
                        }
                        className={cn(
                          "py-2 px-3 rounded-lg border text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                          active
                            ? "bg-muted border-foreground text-foreground"
                            : "bg-background border-border text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn("w-2 h-2 rounded-full", meta.dot)}
                        />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Orders */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Active Orders ({inspectedTable.activeOrderCount})
                </label>
                {inspectedTable.activeOrderCount > 0 && (
                  <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                    Total: {formatCurrency(inspectedTable.activeOrderTotal)}
                  </span>
                )}
              </div>

              {inspectedTable.activeOrders &&
              inspectedTable.activeOrders.length > 0 ? (
                <div className="divide-y divide-border border border-border rounded-lg bg-muted/20">
                  {inspectedTable.activeOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-muted-foreground">
                          #{order.id.slice(0, 6)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-muted border border-border text-[10px] font-bold uppercase tracking-wider text-foreground">
                          {order.status}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDuration(order.createdAt)}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-foreground tabular-nums">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground py-3 px-3 border border-dashed border-border rounded-lg text-center">
                  No active orders on this table
                </p>
              )}
            </div>

            {/* Waiter Assignment */}
            {assignmentEnabled && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Assigned Waiter
                </label>
                <div>{renderWaiterControl(inspectedTable)}</div>
              </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setQrTable(inspectedTable);
                  setCopiedQrLink(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-border bg-muted hover:bg-muted/80 text-xs font-bold uppercase tracking-wider text-foreground cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                QR
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    `/guest/${inspectedTable.hotelSlug}/${inspectedTable.id}`,
                    "_blank",
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-border bg-muted hover:bg-muted/80 text-xs font-bold uppercase tracking-wider text-foreground cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open
              </button>
              {isManager && (
                <>
                  <button
                    type="button"
                    onClick={() => openEdit(inspectedTable)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-border bg-muted hover:bg-muted/80 text-xs font-bold uppercase tracking-wider text-foreground cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableToDelete(inspectedTable)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 text-xs font-bold uppercase tracking-wider text-destructive cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Table Modal */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Add Table"
        description="Create a new table and generate its QR code"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Table Number / Name
            </label>
            <input
              type="text"
              placeholder="e.g. Table 10"
              value={addForm.tableNumber}
              onChange={(e) =>
                setAddForm((prev) => ({ ...prev, tableNumber: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && addForm.tableNumber.trim()) {
                  addTableMutation.mutate(addForm);
                }
              }}
              className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Seats
              </label>
              <input
                type="number"
                min={1}
                value={addForm.capacity}
                onChange={(e) =>
                  setAddForm((prev) => ({
                    ...prev,
                    capacity: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Section
              </label>
              <select
                value={addForm.sectionId}
                onChange={(e) =>
                  setAddForm((prev) => ({ ...prev, sectionId: e.target.value }))
                }
                className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
              >
                <option value="">No section</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="flex-1 py-2.5 border border-border rounded-lg text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => addTableMutation.mutate(addForm)}
              disabled={!addForm.tableNumber.trim() || addTableMutation.isPending}
              className="flex-1 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex justify-center items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {addTableMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Create Table"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Table Modal */}
      <Modal
        isOpen={!!tableToEdit}
        onClose={() => setTableToEdit(null)}
        title="Edit Table"
        description="Update table name, capacity, section, or status"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Table Number / Name
            </label>
            <input
              type="text"
              value={editForm.tableNumber}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, tableNumber: e.target.value }))
              }
              className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Seats
              </label>
              <input
                type="number"
                min={1}
                value={editForm.capacity}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    capacity: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Status
              </label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    status: e.target.value as TableStatus,
                  }))
                }
                className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
              >
                <option value="free">Free</option>
                <option value="occupied">Occupied</option>
                <option value="cleaning">Cleaning</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Section
            </label>
            <select
              value={editForm.sectionId}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, sectionId: e.target.value }))
              }
              className="w-full bg-muted border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-foreground"
            >
              <option value="">No section</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTableToEdit(null)}
              className="flex-1 py-2.5 border border-border rounded-lg text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!tableToEdit || !editForm.tableNumber.trim()) return;
                updateTableMutation.mutate({
                  id: tableToEdit.id,
                  tableNumber: editForm.tableNumber.trim(),
                  capacity: editForm.capacity,
                  sectionId: editForm.sectionId || null,
                  status: editForm.status,
                });
              }}
              disabled={
                !editForm.tableNumber.trim() || updateTableMutation.isPending
              }
              className="flex-1 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex justify-center items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {updateTableMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!tableToDelete}
        onClose={() => setTableToDelete(null)}
        title="Delete Table"
        description="Remove this table permanently"
      >
        <div className="space-y-5">
          <p className="text-sm text-foreground">
            Remove <span className="font-bold">{tableToDelete?.tableNumber}</span>?
            Tables with existing orders cannot be deleted.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTableToDelete(null)}
              className="flex-1 py-2.5 border border-border rounded-lg text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                tableToDelete && deleteTableMutation.mutate(tableToDelete.id)
              }
              disabled={deleteTableMutation.isPending}
              className="flex-1 py-2.5 bg-destructive text-destructive-foreground rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-destructive/90 transition-colors flex justify-center items-center gap-2 cursor-pointer"
            >
              {deleteTableMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Delete Table"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* QR Code Preview Modal */}
      <Modal
        isOpen={!!qrTable}
        onClose={() => setQrTable(null)}
        title={qrTable ? `QR Code — ${qrTable.tableNumber}` : "QR Code"}
        description="Print or share this QR code for guests at this table"
      >
        {qrTable && (
          <div className="space-y-5">
            <div className="bg-white p-4 rounded-xl border border-border w-fit mx-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/tables/${qrTable.id}/qr`}
                alt={`QR code for ${qrTable.tableNumber}`}
                className="w-52 h-52 object-contain"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <a
                href={`/api/tables/${qrTable.id}/qr`}
                download={`table-${qrTable.tableNumber}-qr.png`}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/guest/${qrTable.hotelSlug}/${qrTable.id}`;
                  navigator.clipboard.writeText(url);
                  setCopiedQrLink(true);
                  setTimeout(() => setCopiedQrLink(false), 2000);
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-border bg-muted hover:bg-muted/80 text-foreground text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {copiedQrLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-primary" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy URL
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    `/guest/${qrTable.hotelSlug}/${qrTable.id}`,
                    "_blank",
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-border bg-muted hover:bg-muted/80 text-foreground text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sections Manager Modal */}
      <Modal
        isOpen={isSectionsOpen}
        onClose={() => setIsSectionsOpen(false)}
        title="Table Sections"
        description="Group tables by area (e.g. Patio, Main Hall, VIP)"
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="New section name..."
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newSectionName.trim()) {
                  addSectionMutation.mutate(newSectionName);
                }
              }}
              className="flex-1 bg-muted border border-border rounded-lg px-3.5 py-2 text-sm text-foreground focus:outline-none focus:border-foreground"
            />
            <button
              type="button"
              onClick={() => addSectionMutation.mutate(newSectionName)}
              disabled={!newSectionName.trim() || addSectionMutation.isPending}
              className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer"
            >
              {addSectionMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Add"
              )}
            </button>
          </div>

          {sections.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6 border border-dashed border-border rounded-lg">
              No sections yet. Add one above to organize your floor.
            </p>
          ) : (
            <div className="divide-y divide-border border border-border rounded-lg">
              {sections.map((s) => {
                const count = tables.filter((t) => t.sectionId === s.id).length;
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{s.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        ({count} {count === 1 ? "table" : "tables"})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteSectionMutation.mutate(s.id)}
                      disabled={deleteSectionMutation.isPending}
                      className="p-1.5 text-muted-foreground hover:text-destructive rounded transition-colors cursor-pointer"
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal
        isOpen={isBulkOpen}
        onClose={() => setIsBulkOpen(false)}
        title="Bulk Table Import"
        description="Add multiple tables at once with shared section and capacity"
      >
        <BulkTableImport
          embedded
          onSuccess={() => {
            setIsBulkOpen(false);
            addToast("Tables imported", "success");
          }}
        />
      </Modal>
    </div>
  );
}
