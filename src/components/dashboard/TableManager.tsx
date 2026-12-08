"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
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
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import ActionMenu from "@/components/ui/ActionMenu";
import { useToastStore } from "@/lib/toast-store";

interface Table {
  id: string;
  tableNumber: string;
  capacity?: number;
  status?: string;
  hotelSlug: string;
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

export default function TableManager({ hotelId, settings }: { hotelId: string; settings?: any }) {
  const queryClient = useQueryClient();
  const [newTableNumber, setNewTableNumber] = useState("");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [tableToDelete, setTableToDelete] = useState<Table | null>(null);
  const [tableToEdit, setTableToEdit] = useState<Table | null>(null);
  const [editTableNumber, setEditTableNumber] = useState("");
  const [search, setSearch] = useState("");

  const assignmentEnabled = settings?.enableTableAssignment === true;

  const { data: authInfo } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return null;
      return res.json();
    },
  });
  const isManager = ["owner", "manager", "platform_admin"].includes(authInfo?.role || "");

  const { data: tables = [], isLoading } = useQuery<Table[]>({
    queryKey: ["tables"],
    queryFn: () => fetchJson("/api/tables"),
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

  const { addToast } = useToastStore();

  const assignMutation = useMutation({
    mutationFn: async ({ tableId, userId }: { tableId: string; userId: string }) => {
      const res = await fetch("/api/table-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableId, userId }),
      });
      if (!res.ok) throw new Error("Failed to assign");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["table-assignments"] });
      addToast("Waiter assigned", "success");
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to assign waiter", "error");
    },
  });

  const unassignMutation = useMutation({
    mutationFn: async (tableId: string) => {
      const res = await fetch(`/api/table-assignments?tableId=${tableId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to unassign");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["table-assignments"] });
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to unassign waiter", "error");
    },
  });

  const addTableMutation = useMutation({
    mutationFn: async (tableNumber: string) => {
      const res = await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableNumber: tableNumber.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to add table");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      setNewTableNumber("");
      addToast("Table added", "success");
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to add table", "error");
    },
  });

  const updateTableMutation = useMutation({
    mutationFn: async ({ id, tableNumber }: { id: string; tableNumber: string }) => {
      const res = await fetch(`/api/tables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableNumber: tableNumber.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to update table");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      setIsEditModalOpen(false);
      setTableToEdit(null);
      addToast("Table updated", "success");
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to update table", "error");
    },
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
      setIsDeleteModalOpen(false);
      setTableToDelete(null);
      addToast("Table deleted", "success");
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to delete table", "error");
    },
  });

  function getAssignedWaiter(tableId: string): string | null {
    const a = assignments.find((a) => a.tableId === tableId);
    return a?.userId || null;
  }

  function waiterName(userId: string): string {
    return waiters.find((w) => w.userId === userId)?.name || userId.slice(0, 8);
  }

  const waiterList = waiters.filter((w) => w.role === "waiter");
  const filteredTables = tables.filter((t) =>
    t.tableNumber.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {isManager && (
      <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center bg-card p-8 rounded-xl border border-border shadow-sm dark:shadow-black/10">
        <div>
          <p className="text-xl font-black text-foreground tracking-tighter uppercase">
            Add Table
          </p>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
            Create tables with QR codes for guests.
          </p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <input
            type="text"
            placeholder="e.g. Table 10"
            value={newTableNumber}
            onChange={(e) => setNewTableNumber(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && newTableNumber.trim()) addTableMutation.mutate(newTableNumber); }}
            className="bg-muted border border-border rounded-lg px-5 py-3 text-xs font-black uppercase tracking-widest text-foreground focus:outline-none focus:border-foreground transition-all flex-1 md:w-68"
          />
          <button
            onClick={() => addTableMutation.mutate(newTableNumber)}
            disabled={!newTableNumber.trim() || addTableMutation.isPending}
            className="bg-primary text-primary-foreground px-8 py-3 rounded-lg text-xs font-black uppercase tracking-widest hover:bg-primary/90 transition-all disabled:opacity-50"
          >
            {addTableMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>
      </div>
      )}

      {tables.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search tables..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-card border border-border rounded-lg py-2 pl-10 pr-3 text-sm focus:outline-none focus:border-foreground transition-colors text-foreground"
          />
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-border rounded-xl">
          <QrCode className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-xs font-bold text-muted-foreground">
            {tables.length === 0
              ? "No tables yet. Add your first table above."
              : "No tables match your search."}
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredTables.map((table) => {
          const assigned = getAssignedWaiter(table.id);
          return (
            <div
              key={table.id}
              className="bg-card border border-border rounded-xl p-6 group hover:border-foreground/30 transition-all shadow-sm dark:shadow-black/10 hover:shadow-md relative overflow-hidden"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-muted rounded-lg flex items-center justify-center border border-border group-hover:bg-primary group-hover:border-primary transition-all duration-300">
                  <QrCode className="w-6 h-6 text-muted-foreground group-hover:text-primary-foreground transition-colors" />
                </div>
                {isManager && (
                <ActionMenu
                  actions={[
                    {
                      label: "Edit",
                      icon: <Edit2 className="w-3.5 h-3.5" />,
                      onClick: () => {
                        setTableToEdit(table);
                        setEditTableNumber(table.tableNumber);
                        setIsEditModalOpen(true);
                      },
                    },
                    { label: "Delete", icon: <Trash2 className="w-3.5 h-3.5" />, onClick: () => { setTableToDelete(table); setIsDeleteModalOpen(true); }, danger: true },
                  ]}
                />
                )}
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {table.capacity ?? 4} Seats
                  </span>
                  {table.status && (
                    <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                      {table.status}
                    </span>
                  )}
                </div>
                <h4 className="text-xl font-black text-foreground tracking-tighter uppercase">
                  {table.tableNumber}
                </h4>
              </div>

              {/* Waiter Assignment */}
              {assignmentEnabled && isManager && (
                <div className="mb-4">
                  {assigned ? (
                    <div className="flex items-center justify-between p-2 bg-primary/10 border border-primary/20 rounded-md">
                      <div className="flex items-center gap-2 min-w-0">
                        <User className="w-3 h-3 text-primary shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate">
                          {waiterName(assigned)}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Unassign waiter"
                        onClick={() => unassignMutation.mutate(table.id)}
                        className="p-0.5 hover:bg-primary/20 rounded transition-colors cursor-pointer"
                      >
                        <X className="w-3 h-3 text-primary" />
                      </button>
                    </div>
                  ) : (
                    <select
                      aria-label="Assign waiter"
                      onChange={(e) => {
                        if (e.target.value) {
                          assignMutation.mutate({ tableId: table.id, userId: e.target.value });
                          e.target.value = "";
                        }
                      }}
                      className="w-full p-2 bg-muted border border-dashed border-border rounded-lg text-[9px] font-black uppercase tracking-widest text-muted-foreground focus:outline-none focus:border-foreground cursor-pointer"
                    >
                      <option value="">Assign waiter...</option>
                      {waiterList.map((w) => (
                        <option key={w.userId} value={w.userId}>{w.name || w.userId.slice(0, 8)}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => window.open(`/api/tables/${table.id}/qr`, "_blank")}
                  className="flex items-center justify-center gap-2 bg-muted hover:bg-primary border border-border hover:border-primary text-muted-foreground hover:text-primary-foreground py-3 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
                >
                  <Download className="w-3 h-3" />
                  QR
                </button>
                <button
                  onClick={() => window.open(`/guest/${table.hotelSlug}/${table.id}`, "_blank")}
                  className="flex items-center justify-center gap-2 bg-muted hover:bg-primary border border-border hover:border-primary text-muted-foreground hover:text-primary-foreground py-3 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Rename Table"
        description="Change the table number"
      >
        <div className="space-y-6">
          <input
            type="text"
            value={editTableNumber}
            onChange={(e) => setEditTableNumber(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && editTableNumber.trim() && tableToEdit) {
                updateTableMutation.mutate({ id: tableToEdit.id, tableNumber: editTableNumber });
              }
            }}
            className="w-full bg-muted border border-border rounded-lg px-4 py-3 text-xs font-black uppercase tracking-widest text-foreground focus:outline-none focus:border-foreground"
            autoFocus
          />
          <div className="flex flex-col gap-2">
            <button
              onClick={() => {
                if (editTableNumber.trim() && tableToEdit) {
                  updateTableMutation.mutate({ id: tableToEdit.id, tableNumber: editTableNumber });
                }
              }}
              disabled={!editTableNumber.trim() || updateTableMutation.isPending}
              className="w-full py-4 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-primary/90 transition-all flex justify-center items-center gap-2 disabled:opacity-50"
            >
              {updateTableMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
            </button>
            <button
              onClick={() => setIsEditModalOpen(false)}
              className="w-full py-4 border border-border text-muted-foreground text-[10px] font-black uppercase tracking-widest hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Table"
        description="Remove this table permanently"
      >
        <div className="text-center space-y-6">
          <p className="text-sm font-bold text-foreground uppercase tracking-tight">
            Remove &quot;{tableToDelete?.tableNumber}&quot;?
          </p>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => deleteTableMutation.mutate(tableToDelete!.id)}
              disabled={deleteTableMutation.isPending}
              className="w-full py-4 bg-destructive text-destructive-foreground text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-destructive/90 transition-all flex justify-center items-center gap-2"
            >
              {deleteTableMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm Deletion"}
            </button>
            <button
              onClick={() => setIsDeleteModalOpen(false)}
              className="w-full py-4 border border-border text-muted-foreground text-[10px] font-black uppercase tracking-widest hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
