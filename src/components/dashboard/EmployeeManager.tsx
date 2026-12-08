"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { supabase } from "@/lib/supabase";
import { createStaff } from "@/lib/actions";
import { useToastStore } from "@/lib/toast-store";
import { formatCurrency } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import {
  Users,
  UserPlus,
  Pencil,
  Trash2,
  Loader2,
  Banknote,
  Clock,
} from "lucide-react";
import {
  AdminPill,
  AdminTableCard,
  AdminTableToolbar,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";

interface Employee {
  id: string;
  userId: string;
  name: string | null;
  role: string;
  hasPin?: boolean;
  payType: "hourly" | "monthly";
  payRate: string;
  isClockedIn?: boolean;
  clockInTime?: string | null;
}

const ROLES = [
  { value: "waiter", label: "Waiter" },
  { value: "biller", label: "Biller" },
  { value: "chef", label: "Chef" },
  { value: "kitchen", label: "Kitchen Staff" },
  { value: "busboy", label: "Busboy" },
  { value: "cleaner", label: "Cleaner" },
  { value: "manager", label: "Manager" },
];

export default function EmployeeManager({ hotelId }: { hotelId: string }) {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createPayType, setCreatePayType] = useState<"hourly" | "monthly">("hourly");

  const [editing, setEditing] = useState<Employee | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("waiter");
  const [editPin, setEditPin] = useState("");
  const [editPayType, setEditPayType] = useState<"hourly" | "monthly">("hourly");
  const [editPayRate, setEditPayRate] = useState("0");

  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  const { data: employees = [], isLoading } = useQuery<Employee[]>({
    queryKey: ["staff-list", hotelId],
    queryFn: () => fetchJson(`/api/staff/clock-by-name?hotelId=${hotelId}`),
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (!hotelId) return;
    const channel = supabase
      .channel(`employees-attendance-${hotelId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "staff_attendance", filter: `hotel_id=eq.${hotelId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["staff-list", hotelId] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId, queryClient]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return employees.filter((e) => {
      if (roleFilter !== "all" && e.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (e.name && e.name.toLowerCase().includes(q)) ||
        e.role.toLowerCase().includes(q)
      );
    });
  }, [employees, roleFilter, search]);

  const clockedInCount = employees.filter((e) => e.isClockedIn).length;
  const monthlyFixedTotal = employees
    .filter((e) => e.payType === "monthly")
    .reduce((sum, e) => sum + parseFloat(e.payRate || "0"), 0);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreating(true);
    const formData = new FormData(e.currentTarget);
    formData.set("hotelId", hotelId);
    try {
      await createStaff(formData);
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ["staff-list", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      addToast("Staff member created", "success");
    } catch (err: any) {
      addToast(err.message || "Failed to create staff", "error");
    } finally {
      setCreating(false);
    }
  }

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const body: Record<string, any> = {
        name: editName,
        role: editRole,
        payType: editPayType,
        payRate: editPayRate,
      };
      if (editPin.trim()) body.pin = editPin.trim();
      const res = await fetch(`/api/staff/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      return data;
    },
    onSuccess: () => {
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["staff-list", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      addToast("Staff updated", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/staff/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      return data;
    },
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["staff-list", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      addToast("Staff removed", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  function openEdit(emp: Employee) {
    setEditing(emp);
    setEditName(emp.name || "");
    setEditRole(emp.role);
    setEditPin("");
    setEditPayType(emp.payType || "hourly");
    setEditPayRate(emp.payRate || "0");
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Staff</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Create, edit, and manage employees, PINs, and pay rates
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-2 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Add Staff
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Staff</p>
            <p className="text-xl font-bold text-foreground mt-1">{employees.length}</p>
          </div>
          <Users className="w-5 h-5 text-primary" />
        </div>
        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Clocked In</p>
            <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1">{clockedInCount}</p>
          </div>
          <Clock className="w-5 h-5 text-green-600 dark:text-green-400" />
        </div>
        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Fixed Monthly Salaries</p>
            <p className="text-xl font-bold text-foreground mt-1">{formatCurrency(monthlyFixedTotal.toFixed(2))}</p>
          </div>
          <Banknote className="w-5 h-5 text-primary" />
        </div>
      </div>

      {/* Staff AdminTable */}
      <AdminTableCard>
        <AdminTableToolbar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search staff by name or role..."
          rightText={`${filtered.length} staff`}
          filters={
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
            >
              <option value="all">Role: All</option>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={TABLE_HEAD_ROW}>
                <AdminTh icon={<Users className="w-3.5 h-3.5" />}>Name</AdminTh>
                <AdminTh>Role</AdminTh>
                <AdminTh icon={<Clock className="w-3.5 h-3.5" />}>Clock</AdminTh>
                <AdminTh>PIN</AdminTh>
                <AdminTh icon={<Banknote className="w-3.5 h-3.5" />}>Pay Rate</AdminTh>
                <AdminTh align="right">Actions</AdminTh>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <Users className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-xs font-medium text-muted-foreground">No staff members found</p>
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id} className={TABLE_TR}>
                    <td className={`${TABLE_TD} font-semibold text-foreground`}>{emp.name || "Unknown"}</td>
                    <td className={TABLE_TD}>
                      <AdminPill variant={emp.role === "owner" ? "blue" : emp.role === "manager" ? "green" : "neutral"}>
                        {emp.role}
                      </AdminPill>
                    </td>
                    <td className={TABLE_TD}>
                      <AdminPill variant={emp.isClockedIn ? "green" : "neutral"}>
                        {emp.isClockedIn ? "Clocked In" : "Out"}
                      </AdminPill>
                    </td>
                    <td className={TABLE_TD}>
                      <AdminPill variant={emp.hasPin ? "blue" : "neutral"}>
                        {emp.hasPin ? "Set" : "None"}
                      </AdminPill>
                    </td>
                    <td className={`${TABLE_TD} font-mono font-semibold text-foreground`}>
                      {Number(emp.payRate || 0) > 0
                        ? `${formatCurrency(emp.payRate)}/${emp.payType === "monthly" ? "mo" : "hr"}`
                        : "Not set"}
                    </td>
                    <td className={`${TABLE_TD} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${emp.name || "staff"}`}
                          onClick={() => openEdit(emp)}
                          className="p-1.5 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {emp.role !== "owner" && (
                          <button
                            type="button"
                            aria-label={`Remove ${emp.name || "staff"}`}
                            onClick={() => setDeleteTarget(emp)}
                            className="p-1.5 hover:bg-destructive/10 rounded transition-colors text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </AdminTableCard>

      {/* Create Staff Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Staff"
        description="Create a new employee with PIN and pay rate"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Full Name</label>
            <input name="name" required type="text" placeholder="e.g. Abebe Kebede" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Role</label>
              <select name="role" required className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary">
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">PIN (4-6 digits)</label>
              <input name="pin" type="text" inputMode="numeric" maxLength={6} placeholder="Auto if blank" className="w-full p-3 border border-border rounded-lg text-xs font-mono bg-card text-foreground focus:outline-none focus:border-primary" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pay Type</label>
              <select name="payType" value={createPayType} onChange={(e) => setCreatePayType(e.target.value as "hourly" | "monthly")} className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary">
                <option value="hourly">Per Hour</option>
                <option value="monthly">Per Month</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Rate (ETB/{createPayType === "monthly" ? "mo" : "hr"})</label>
              <input name="payRate" type="number" min="0" step="0.01" defaultValue="0" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Email (Optional)</label>
            <input name="email" type="email" placeholder="Leave blank if no login needed" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary" />
          </div>
          <button type="submit" disabled={creating} className="w-full py-3 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50">
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Staff Member"}
          </button>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title={`Edit ${editing?.name || "Staff"}`}
        description="Update role, PIN, and pay rate"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Full Name</label>
            <input value={editName} onChange={(e) => setEditName(e.target.value)} type="text" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Role</label>
              <select value={editRole} onChange={(e) => setEditRole(e.target.value)} disabled={editing?.role === "owner"} className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary disabled:opacity-50">
                {editing?.role === "owner" && <option value="owner">Owner</option>}
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Reset PIN (Optional)</label>
              <input value={editPin} onChange={(e) => setEditPin(e.target.value)} type="password" inputMode="numeric" maxLength={6} placeholder="Leave blank to keep" className="w-full p-3 border border-border rounded-lg text-xs font-mono bg-card text-foreground focus:outline-none focus:border-primary" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pay Type</label>
              <select value={editPayType} onChange={(e) => setEditPayType(e.target.value as "hourly" | "monthly")} className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary">
                <option value="hourly">Per Hour</option>
                <option value="monthly">Per Month</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Rate (ETB/{editPayType === "monthly" ? "mo" : "hr"})</label>
              <input value={editPayRate} onChange={(e) => setEditPayRate(e.target.value)} type="number" min="0" step="0.01" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground focus:outline-none focus:border-primary" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
            className="w-full py-3 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Remove Staff"
        message={`Remove ${deleteTarget?.name || "this staff member"} from your hotel?`}
        confirmLabel={deleteMutation.isPending ? "Removing..." : "Remove"}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
