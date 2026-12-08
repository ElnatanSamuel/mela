"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { formatCurrency, cn } from "@/lib/utils";
import { useToastStore } from "@/lib/toast-store";
import { Modal } from "@/components/ui/Modal";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Users,
  Repeat,
  Plus,
  Loader2,
  Trash2,
  RefreshCw,
  Receipt,
} from "lucide-react";

import {
  AdminPill,
  AdminTableCard,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";

interface BillingResponse {
  month: string;
  summary: {
    totalIncoming: number;
    totalOutgoing: number;
    netBalance: number;
    totalStaffPay: number;
    totalPayrollOwed: number;
    currentInventoryValue: number;
  };
  incomingOrders: {
    id: string;
    totalAmount: string;
    orderType: string;
    createdAt: string;
  }[];
  expenses: {
    id: string;
    category: "staff" | "inventory" | "recurring" | "other";
    title: string;
    amount: string;
    paidAt: string;
    notes: string | null;
  }[];
  payroll: {
    id: string;
    userId: string;
    name: string | null;
    role: string;
    payType: "hourly" | "monthly";
    payRate: string;
    hoursWorked: number;
    calculatedPay: number;
    paidThisMonth: number;
    remainingDue: number;
  }[];
  recurringItems: {
    id: string;
    inventoryItemId: string | null;
    name: string;
    unit: string;
    quantity: string;
    unitCost: string;
    frequency: "daily" | "weekly" | "monthly";
    nextDueAt: string;
    lastLoggedAt: string | null;
  }[];
  inventoryItems: {
    id: string;
    name: string;
    unit: string;
  }[];
}

export default function BillingManager({ hotelId }: { hotelId: string }) {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();

  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  );
  const [tab, setTab] = useState<"ledger" | "payroll" | "recurring">("ledger");

  const [expenseModal, setExpenseModal] = useState(false);
  const [expCategory, setExpCategory] = useState<"inventory" | "staff" | "other">("inventory");
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expNotes, setExpNotes] = useState("");

  const [recurringModal, setRecurringModal] = useState(false);
  const [recName, setRecName] = useState("");
  const [recInvId, setRecInvId] = useState("");
  const [recUnit, setRecUnit] = useState("kg");
  const [recQty, setRecQty] = useState("1");
  const [recUnitCost, setRecUnitCost] = useState("0");
  const [recFreq, setRecFreq] = useState<"daily" | "weekly" | "monthly">("weekly");

  const { data, isLoading } = useQuery<BillingResponse>({
    queryKey: ["billing", hotelId, month],
    queryFn: () => fetchJson(`/api/billing?month=${month}`),
  });

  const actionMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing", hotelId, month] });
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const summary = data?.summary || {
    totalIncoming: 0,
    totalOutgoing: 0,
    netBalance: 0,
    totalStaffPay: 0,
    totalPayrollOwed: 0,
    currentInventoryValue: 0,
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Billing</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Track incoming money, staff payouts, inventory costs, and recurring bills
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setExpenseModal(true)}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Log Expense
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Money In</span>
            <ArrowDownLeft className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1.5">
            {formatCurrency(summary.totalIncoming.toFixed(2))}
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Money Out</span>
            <ArrowUpRight className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-xl font-bold text-red-600 dark:text-red-400 mt-1.5">
            {formatCurrency(summary.totalOutgoing.toFixed(2))}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            Includes {formatCurrency(summary.totalStaffPay.toFixed(2))} staff pay
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Net Balance</span>
            <Wallet className="w-4 h-4 text-primary" />
          </div>
          <p className={cn("text-xl font-bold mt-1.5", summary.netBalance >= 0 ? "text-foreground" : "text-red-600 dark:text-red-400")}>
            {formatCurrency(summary.netBalance.toFixed(2))}
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Inventory Stock Value</span>
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-xl font-bold text-foreground mt-1.5">
            {formatCurrency(summary.currentInventoryValue.toFixed(2))}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            Staff due: {formatCurrency(summary.totalPayrollOwed.toFixed(2))}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {[
          { id: "ledger", label: "Money In & Out" },
          { id: "payroll", label: "Staff Payments" },
          { id: "recurring", label: "Recurring Inventory" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={cn(
              "px-4 py-2 rounded-lg text-xs font-semibold transition-colors",
              tab === t.id
                ? "bg-primary text-primary-foreground"
                : "bg-card border border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : tab === "ledger" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Incoming Orders Table */}
          <AdminTableCard>
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-widest text-foreground">Incoming Orders</h3>
              <AdminPill variant="green">{data?.incomingOrders.length || 0} paid</AdminPill>
            </div>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full">
                <thead>
                  <tr className={TABLE_HEAD_ROW}>
                    <AdminTh>Order</AdminTh>
                    <AdminTh>Type</AdminTh>
                    <AdminTh>Date</AdminTh>
                    <AdminTh align="right">Amount</AdminTh>
                  </tr>
                </thead>
                <tbody>
                  {!data?.incomingOrders.length ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center">
                        <Receipt className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">No paid orders this month</p>
                      </td>
                    </tr>
                  ) : (
                    data.incomingOrders.map((ord) => (
                      <tr key={ord.id} className={TABLE_TR}>
                        <td className={`${TABLE_TD} font-mono text-foreground`}>#{ord.id.slice(0, 8)}</td>
                        <td className={`${TABLE_TD} uppercase text-[10px] font-bold text-muted-foreground`}>{ord.orderType}</td>
                        <td className={`${TABLE_TD} text-muted-foreground`}>{new Date(ord.createdAt).toLocaleDateString()}</td>
                        <td className={`${TABLE_TD} text-right font-bold text-green-600 dark:text-green-400`}>+{formatCurrency(ord.totalAmount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </AdminTableCard>

          {/* Outgoing Expenses Table */}
          <AdminTableCard>
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-widest text-foreground">Outgoing Expenses</h3>
              <AdminPill variant="red">{data?.expenses.length || 0} entries</AdminPill>
            </div>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full">
                <thead>
                  <tr className={TABLE_HEAD_ROW}>
                    <AdminTh>Item</AdminTh>
                    <AdminTh>Category</AdminTh>
                    <AdminTh align="right">Amount</AdminTh>
                    <AdminTh align="right">Action</AdminTh>
                  </tr>
                </thead>
                <tbody>
                  {!data?.expenses.length ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center">
                        <Wallet className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">No expenses logged this month</p>
                      </td>
                    </tr>
                  ) : (
                    data.expenses.map((exp) => (
                      <tr key={exp.id} className={TABLE_TR}>
                        <td className={TABLE_TD}>
                          <p className="font-semibold text-foreground">{exp.title}</p>
                          <p className="text-[10px] text-muted-foreground">{new Date(exp.paidAt).toLocaleDateString()}</p>
                        </td>
                        <td className={TABLE_TD}>
                          <AdminPill variant={exp.category === "staff" ? "blue" : exp.category === "recurring" ? "amber" : "neutral"}>
                            {exp.category}
                          </AdminPill>
                        </td>
                        <td className={`${TABLE_TD} text-right font-bold text-red-600 dark:text-red-400`}>-{formatCurrency(exp.amount)}</td>
                        <td className={`${TABLE_TD} text-right`}>
                          <button
                            type="button"
                            aria-label={`Delete ${exp.title}`}
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ action: "delete_expense", id: exp.id })}
                            className="p-1 text-muted-foreground hover:text-destructive rounded transition-colors disabled:opacity-50"
                          >
                            {actionMutation.isPending && actionMutation.variables?.id === exp.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </AdminTableCard>
        </div>
      ) : tab === "payroll" ? (
        <AdminTableCard>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className={TABLE_HEAD_ROW}>
                  <AdminTh>Staff</AdminTh>
                  <AdminTh>Rate</AdminTh>
                  <AdminTh align="right">Hours</AdminTh>
                  <AdminTh align="right">Earned</AdminTh>
                  <AdminTh align="right">Paid</AdminTh>
                  <AdminTh align="right">Due</AdminTh>
                  <AdminTh align="right">Action</AdminTh>
                </tr>
              </thead>
              <tbody>
                {!data?.payroll.length ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-xs text-muted-foreground">
                      No staff members yet
                    </td>
                  </tr>
                ) : (
                  data.payroll.map((p) => (
                    <tr key={p.id} className={TABLE_TR}>
                      <td className={TABLE_TD}>
                        <p className="font-semibold text-foreground">{p.name || "Unknown"}</p>
                        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{p.role}</p>
                      </td>
                      <td className={`${TABLE_TD} font-mono text-foreground`}>
                        {formatCurrency(p.payRate)}/{p.payType === "monthly" ? "mo" : "hr"}
                      </td>
                      <td className={`${TABLE_TD} text-right font-mono text-foreground`}>{p.hoursWorked}h</td>
                      <td className={`${TABLE_TD} text-right font-semibold text-foreground`}>{formatCurrency(p.calculatedPay.toFixed(2))}</td>
                      <td className={`${TABLE_TD} text-right font-semibold text-green-600 dark:text-green-400`}>{formatCurrency(p.paidThisMonth.toFixed(2))}</td>
                      <td className={`${TABLE_TD} text-right font-semibold text-amber-600 dark:text-amber-400`}>{formatCurrency(p.remainingDue.toFixed(2))}</td>
                      <td className={`${TABLE_TD} text-right`}>
                        <button
                          type="button"
                          disabled={p.remainingDue <= 0 || actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate(
                              {
                                action: "pay_staff",
                                staffUserId: p.userId,
                                title: `Payroll: ${p.name || p.role}`,
                                amount: p.remainingDue,
                              },
                              { onSuccess: () => addToast(`Recorded payout for ${p.name}`, "success") }
                            )
                          }
                          className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-[10px] font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1.5"
                        >
                          {actionMutation.isPending && actionMutation.variables?.staffUserId === p.userId ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : null}
                          Pay Due
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </AdminTableCard>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setRecurringModal(true)}
              className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90 flex items-center gap-1.5"
            >
              <Repeat className="w-4 h-4" />
              Add Recurring Item
            </button>
          </div>
          {!data?.recurringItems.length ? (
            <div className="py-16 text-center bg-card border border-dashed border-border rounded-xl">
              <Repeat className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">No recurring inventory items yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.recurringItems.map((item) => {
                const totalCost = parseFloat(item.quantity) * parseFloat(item.unitCost);
                const isDue = new Date(item.nextDueAt) <= new Date();
                return (
                  <div key={item.id} className="bg-card border border-border rounded-xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-foreground">{item.name}</h4>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-0.5">
                          {item.quantity} {item.unit} • {item.frequency}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-widest border",
                          isDue
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                            : "bg-muted text-muted-foreground border-border"
                        )}
                      >
                        {isDue ? "Due" : new Date(item.nextDueAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Restock Cost</span>
                      <span className="font-bold text-foreground">{formatCurrency(totalCost.toFixed(2))}</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={actionMutation.isPending}
                        onClick={() =>
                          actionMutation.mutate(
                            { action: "log_recurring", recurringId: item.id },
                            { onSuccess: () => addToast(`Logged restock for ${item.name}`, "success") }
                          )
                        }
                        className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-[10px] font-bold uppercase tracking-widest hover:opacity-90 flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {actionMutation.isPending && actionMutation.variables?.recurringId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3 h-3" />
                        )}
                        Restock &amp; Pay
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        disabled={actionMutation.isPending}
                        onClick={() => actionMutation.mutate({ action: "delete_recurring", id: item.id })}
                        className="p-2 bg-muted border border-border rounded-lg text-muted-foreground hover:text-destructive disabled:opacity-50"
                      >
                        {actionMutation.isPending && actionMutation.variables?.id === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Log Expense Modal */}
      <Modal
        isOpen={expenseModal}
        onClose={() => setExpenseModal(false)}
        title="Log Expense"
        description="Record an outgoing payment (inventory, staff, or bill)"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Category</label>
            <select value={expCategory} onChange={(e) => setExpCategory(e.target.value as any)} className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground">
              <option value="inventory">Inventory Purchase</option>
              <option value="staff">Staff Payment</option>
              <option value="other">Other Expense</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Title</label>
            <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} type="text" placeholder="e.g. Fresh vegetables restock" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Amount (ETB)</label>
            <input value={expAmount} onChange={(e) => setExpAmount(e.target.value)} type="number" min="0" step="0.01" placeholder="0.00" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Notes (Optional)</label>
            <input value={expNotes} onChange={(e) => setExpNotes(e.target.value)} type="text" placeholder="Receipt # or supplier" className="w-full p-3 border border-border rounded-lg text-xs bg-card text-foreground" />
          </div>
          <button
            type="button"
            disabled={actionMutation.isPending || !expTitle.trim() || !expAmount}
            onClick={() =>
              actionMutation.mutate(
                { action: "add_expense", category: expCategory, title: expTitle, amount: expAmount, notes: expNotes },
                {
                  onSuccess: () => {
                    setExpenseModal(false);
                    setExpTitle("");
                    setExpAmount("");
                    setExpNotes("");
                    addToast("Expense logged", "success");
                  },
                }
              )
            }
            className="w-full py-3 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            Save Expense
          </button>
        </div>
      </Modal>

      {/* Add Recurring Inventory Modal */}
      <Modal
        isOpen={recurringModal}
        onClose={() => setRecurringModal(false)}
        title="Add Recurring Inventory"
        description="Set up repeating supply purchases with automatic stock updates"
      >
        <div className="space-y-4">
          {data?.inventoryItems && data.inventoryItems.length > 0 && (
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Link Inventory Item (Optional)</label>
              <select
                value={recInvId}
                onChange={(e) => {
                  const id = e.target.value;
                  setRecInvId(id);
                  const found = data.inventoryItems.find((i) => i.id === id);
                  if (found) {
                    setRecName(found.name);
                    setRecUnit(found.unit);
                  }
                }}
                className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground"
              >
                <option value="">Custom item (not linked)</option>
                {data.inventoryItems.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Item Name</label>
            <input value={recName} onChange={(e) => setRecName(e.target.value)} type="text" placeholder="e.g. Milk" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Qty</label>
              <input value={recQty} onChange={(e) => setRecQty(e.target.value)} type="number" min="0.01" step="0.01" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Unit</label>
              <input value={recUnit} onChange={(e) => setRecUnit(e.target.value)} type="text" placeholder="L / kg" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Unit Cost</label>
              <input value={recUnitCost} onChange={(e) => setRecUnitCost(e.target.value)} type="number" min="0" step="0.01" className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Frequency</label>
            <select value={recFreq} onChange={(e) => setRecFreq(e.target.value as any)} className="w-full p-3 border border-border rounded-lg text-xs font-bold bg-card text-foreground">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <button
            type="button"
            disabled={actionMutation.isPending || !recName.trim()}
            onClick={() =>
              actionMutation.mutate(
                {
                  action: "add_recurring",
                  name: recName,
                  inventoryItemId: recInvId || null,
                  unit: recUnit,
                  quantity: recQty,
                  unitCost: recUnitCost,
                  frequency: recFreq,
                },
                {
                  onSuccess: () => {
                    setRecurringModal(false);
                    setRecName("");
                    setRecInvId("");
                    addToast("Recurring item added", "success");
                  },
                }
              )
            }
            className="w-full py-3 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            Save Recurring Item
          </button>
        </div>
      </Modal>
    </div>
  );
}
