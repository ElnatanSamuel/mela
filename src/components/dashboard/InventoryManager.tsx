"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Minus,
  Loader2,
  X,
  Edit3,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import ActionMenu from "@/components/ui/ActionMenu";
import { useToastStore } from "@/lib/toast-store";
import { motion } from "framer-motion";
import { cn, formatCurrency } from "@/lib/utils";
import {
  AdminPill,
  AdminTableCard,
  AdminTableToolbar,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";

interface InventoryItem {
  id: string;
  hotelId: string;
  name: string;
  unit: string;
  stockQuantity: string;
  unitPrice: string;
  lowStockThreshold: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface LowStockItem {
  id: string;
  name: string;
  unit: string;
  stockQuantity: string;
  lowStockThreshold: string;
}

export default function InventoryManager({ hotelId }: { hotelId: string }) {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);

  const { data: items = [], isLoading } = useQuery<InventoryItem[]>({
    queryKey: ["inventory", hotelId, search],
    queryFn: () => {
      const params = new URLSearchParams({ hotelId });
      if (search) params.set("search", search);
      return fetchJson(`/api/inventory?${params}`);
    },
  });

  const { data: lowStock = [] } = useQuery<LowStockItem[]>({
    queryKey: ["inventory-low-stock", hotelId],
    queryFn: () => fetchJson(`/api/inventory/low-stock?hotelId=${hotelId}`),
    refetchInterval: 30000,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/inventory/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["inventory-low-stock", hotelId] });
      setDeleteTarget(null);
      addToast("Item deleted", "success");
    },
    onError: (err: Error) => {
      addToast(err.message || "Failed to delete item", "error");
    },
  });

  const stockMutation = useMutation({
    mutationFn: async ({ id, delta }: { id: string; delta: number }) => {
      const item = items.find((i) => i.id === id);
      if (!item) throw new Error("Not found");
      const newQty = Math.max(0, parseFloat(item.stockQuantity) + delta);
      const res = await fetch(`/api/inventory/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockQuantity: String(newQty) }),
      });
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    },
    onMutate: async ({ id, delta }) => {
      const key = ["inventory", hotelId, search];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<InventoryItem[]>(key);
      queryClient.setQueryData<InventoryItem[]>(key, (old) =>
        old?.map((i) =>
          i.id === id
            ? { ...i, stockQuantity: String(Math.max(0, parseFloat(i.stockQuantity) + delta)) }
            : i,
        ),
      );
      return { prev, key };
    },
    onError: (err: Error, _vars, context) => {
      if (context?.prev && context?.key) {
        queryClient.setQueryData(context.key, context.prev);
      }
      addToast(err.message || "Failed to update stock", "error");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["inventory-low-stock", hotelId] });
    },
  });

  function getStockStatus(item: InventoryItem): "good" | "low" | "empty" {
    const qty = parseFloat(item.stockQuantity);
    const threshold = parseFloat(item.lowStockThreshold);
    if (qty <= 0) return "empty";
    if (qty <= threshold) return "low";
    return "good";
  }

  function statusStyles(status: "good" | "low" | "empty") {
    switch (status) {
      case "good":
        return "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/25";
      case "low":
        return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25";
      case "empty":
        return "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25";
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-xl p-6 shadow-sm dark:shadow-black/10"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-foreground" />
          <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
            Inventory
          </h3>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Item
        </button>
      </div>

      {lowStock.length > 0 && (
        <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <p className="text-[9px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-widest">
            {lowStock.length} item{lowStock.length > 1 ? "s" : ""} low on stock — reorder soon
          </p>
        </div>
      )}

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search inventory..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground transition-colors uppercase tracking-tight"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-border rounded-xl">
          <Package className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">
            {search ? "No items match your search" : "No inventory items yet"}
          </p>
          {!search && (
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-primary text-primary-foreground px-6 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all"
            >
              <Plus className="w-3.5 h-3.5 inline mr-2" />
              Add Your First Item
            </button>
          )}
        </div>
      ) : (
        <AdminTableCard>
          <AdminTableToolbar
            search={search}
            onSearchChange={setSearch}
            placeholder="Search inventory..."
            rightText={`${items.length} item${items.length !== 1 ? "s" : ""}`}
          />
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className={TABLE_HEAD_ROW}>
                  <AdminTh>Item</AdminTh>
                  <AdminTh>Unit</AdminTh>
                  <AdminTh align="right">Unit Price</AdminTh>
                  <AdminTh align="right">Stock</AdminTh>
                  <AdminTh align="right">Threshold</AdminTh>
                  <AdminTh align="left">Status</AdminTh>
                  <AdminTh align="right">Actions</AdminTh>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const status = getStockStatus(item);
                  return (
                    <tr key={item.id} className={TABLE_TR}>
                      <td className={`${TABLE_TD} font-semibold text-foreground`}>
                        {item.name}
                      </td>
                      <td className={`${TABLE_TD} text-muted-foreground uppercase`}>
                        {item.unit}
                      </td>
                      <td className={`${TABLE_TD} text-right font-mono text-foreground`}>
                        {formatCurrency(item.unitPrice || "0")}
                      </td>
                      <td className={`${TABLE_TD} text-right font-semibold text-foreground`}>
                        {parseFloat(item.stockQuantity).toFixed(1)}
                      </td>
                      <td className={`${TABLE_TD} text-right text-muted-foreground`}>
                        {parseFloat(item.lowStockThreshold).toFixed(1)}
                      </td>
                      <td className={TABLE_TD}>
                        <AdminPill variant={status === "good" ? "green" : status === "low" ? "amber" : "red"}>
                          {status === "good" ? "OK" : status === "low" ? "Low" : "Empty"}
                        </AdminPill>
                      </td>
                      <td className={`${TABLE_TD} text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          <div className="flex items-center border border-border rounded-lg overflow-hidden">
                            <button
                              type="button"
                              aria-label={`Decrease ${item.name}`}
                              onClick={() => stockMutation.mutate({ id: item.id, delta: -1 })}
                              disabled={parseFloat(item.stockQuantity) <= 0}
                              className="p-1.5 hover:bg-muted transition-colors disabled:opacity-30"
                            >
                              <Minus className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                            <span className="px-2 text-xs font-semibold text-foreground min-w-[24px] text-center">{parseFloat(item.stockQuantity).toFixed(1)}</span>
                            <button
                              type="button"
                              aria-label={`Increase ${item.name}`}
                              onClick={() => stockMutation.mutate({ id: item.id, delta: 1 })}
                              className="p-1.5 hover:bg-muted transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                          </div>
                          <ActionMenu
                            actions={[
                              { label: "Edit", icon: <Edit3 className="w-3.5 h-3.5" />, onClick: () => { setEditingItem(item); setShowEditModal(true); } },
                              { label: "Delete", icon: <Trash2 className="w-3.5 h-3.5" />, onClick: () => setDeleteTarget(item), danger: true },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </AdminTableCard>
      )}

      <AddItemModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        hotelId={hotelId}
      />

      {editingItem && (
        <EditItemModal
          isOpen={showEditModal}
          onClose={() => { setShowEditModal(false); setEditingItem(null); }}
          item={editingItem}
          hotelId={hotelId}
        />
      )}

      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Item"
        message={`Remove "${deleteTarget?.name}" from inventory?`}
        confirmLabel="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </motion.div>
  );
}

function AddItemModal({
  isOpen,
  onClose,
  hotelId,
}: {
  isOpen: boolean;
  onClose: () => void;
  hotelId: string;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [stockQty, setStockQty] = useState("0");
  const [unitPrice, setUnitPrice] = useState("0");
  const [threshold, setThreshold] = useState("0");
  const [recurrence, setRecurrence] = useState<"none" | "daily" | "weekly" | "monthly">("none");

  const addMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          unit,
          stockQuantity: stockQty,
          unitPrice,
          lowStockThreshold: threshold,
          recurrence,
        }),
      });
      if (!res.ok) throw new Error("Failed to add");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["inventory-low-stock", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      setName("");
      setUnit("");
      setStockQty("0");
      setUnitPrice("0");
      setThreshold("0");
      setRecurrence("none");
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Inventory Item" description="Create a new stock item">
      <div className="space-y-4">
        <div>
          <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors uppercase tracking-tight"
            placeholder="e.g. Tomatoes"
          />
        </div>
        <div>
          <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Unit</label>
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors uppercase tracking-tight"
            placeholder="e.g. kg, pcs, L"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Stock Qty</label>
            <input
              type="number"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
              step="0.1"
            />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Unit Price (ETB)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Low Threshold</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
              step="0.1"
            />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Recurrence</label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as any)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
            >
              <option value="none">One-time</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>
        <button
          onClick={() => addMutation.mutate()}
          disabled={!name || !unit || addMutation.isPending}
          className="w-full py-4 bg-primary text-primary-foreground rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {addMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Item"}
        </button>
      </div>
    </Modal>
  );
}

function EditItemModal({
  isOpen,
  onClose,
  item,
  hotelId,
}: {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem;
  hotelId: string;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(item.name);
  const [unit, setUnit] = useState(item.unit);
  const [stockQty, setStockQty] = useState(item.stockQuantity);
  const [unitPrice, setUnitPrice] = useState(item.unitPrice || "0");
  const [threshold, setThreshold] = useState(item.lowStockThreshold);

  const editMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/inventory/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          unit,
          stockQuantity: stockQty,
          unitPrice,
          lowStockThreshold: threshold,
        }),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["inventory-low-stock", hotelId] });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Inventory Item" description="Update item details">
      <div className="space-y-4">
        <div>
          <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors uppercase tracking-tight"
          />
        </div>
        <div>
          <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Unit</label>
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors uppercase tracking-tight"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Stock Qty</label>
            <input
              type="number"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
              step="0.1"
            />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Unit Price</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
            />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Low Threshold</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full px-3 py-3 bg-muted border border-border rounded-lg text-xs font-bold text-foreground focus:outline-none focus:border-foreground transition-colors"
              step="0.1"
            />
          </div>
        </div>
        <button
          onClick={() => editMutation.mutate()}
          disabled={!name || !unit || editMutation.isPending}
          className="w-full py-4 bg-primary text-primary-foreground rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {editMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
        </button>
      </div>
    </Modal>
  );
}
