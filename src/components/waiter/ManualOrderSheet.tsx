"use client";

import React, { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/lib/toast-store";
import {
  X,
  Plus,
  Minus,
  Search,
  Loader2,
  ShoppingBag,
  Banknote,
  Smartphone,
} from "lucide-react";

interface TableItem {
  id: string;
  tableNumber: string;
  capacity?: number;
  status?: string;
}

interface MenuItem {
  id: string;
  name: string;
  price: string;
  categoryId: string;
  isAvailable?: boolean;
}

interface CategoryItem {
  id: string;
  name: string;
}

interface ManualOrderSheetProps {
  hotelId: string;
  role: string;
  assignmentEnabled: boolean;
  assignedTableIds: string[];
  onClose: () => void;
  onOrderCreated: () => void;
}

export function ManualOrderSheet({
  hotelId,
  role,
  assignmentEnabled,
  assignedTableIds,
  onClose,
  onOrderCreated,
}: ManualOrderSheetProps) {
  const addToast = useToastStore((s) => s.addToast);
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const isWaiterScoped = assignmentEnabled && role === "waiter";
  const [tableScope, setTableScope] = useState<"mine" | "all">(
    isWaiterScoped && assignedTableIds.length > 0 ? "mine" : "all"
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<"cash" | "digital">("cash");
  const [customerPhone, setCustomerPhone] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});

  const { data: tables = [], isLoading: tablesLoading } = useQuery<TableItem[]>({
    queryKey: ["waiter-tables", hotelId],
    queryFn: async () => {
      const res = await fetch("/api/tables");
      if (!res.ok) throw new Error("Failed to load tables");
      return res.json();
    },
    staleTime: 60_000,
  });

  const { data: categories = [] } = useQuery<CategoryItem[]>({
    queryKey: ["waiter-categories", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/categories?hotelId=${hotelId}`);
      if (!res.ok) throw new Error("Failed to load categories");
      return res.json();
    },
    staleTime: 60_000,
  });

  const { data: menu = [], isLoading: menuLoading } = useQuery<MenuItem[]>({
    queryKey: ["waiter-menu", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/menu?hotelId=${hotelId}`);
      if (!res.ok) throw new Error("Failed to load menu");
      return res.json();
    },
    staleTime: 60_000,
  });

  const { myTables, allTablesSorted } = useMemo(() => {
    const sorted = [...tables].sort((a, b) =>
      a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true })
    );
    const mine = sorted.filter((t) => assignedTableIds.includes(t.id));
    return { myTables: mine, allTablesSorted: sorted };
  }, [tables, assignedTableIds]);

  const visibleTables = useMemo(() => {
    if (isWaiterScoped && tableScope === "mine") {
      return myTables;
    }
    if (isWaiterScoped && tableScope === "all") {
      const mySet = new Set(assignedTableIds);
      return [
        ...allTablesSorted.filter((t) => mySet.has(t.id)),
        ...allTablesSorted.filter((t) => !mySet.has(t.id)),
      ];
    }
    return allTablesSorted;
  }, [isWaiterScoped, tableScope, myTables, allTablesSorted, assignedTableIds]);

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.filter((item) => {
      if (item.isAvailable === false) return false;
      if (selectedCategoryId !== "all" && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menu, selectedCategoryId, search]);

  const { totalCount, subtotal } = useMemo(() => {
    let count = 0;
    let sum = 0;
    for (const [id, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const item = menu.find((m) => m.id === id);
      if (!item) continue;
      count += qty;
      sum += parseFloat(item.price) * qty;
    }
    return { totalCount: count, subtotal: sum };
  }, [cart, menu]);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = (prev[id] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const placeOrderMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTableId) throw new Error("Select a table first");
      if (totalCount === 0) throw new Error("Add at least one item");

      const cartItems: Record<string, { qty: number }> = {};
      for (const [id, qty] of Object.entries(cart)) {
        if (qty > 0) cartItems[id] = { qty };
      }

      const res = await fetch("/api/guest/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelId,
          tableId: selectedTableId,
          cartItems,
          orderType,
          customerPhone: customerPhone.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place order");
      return data;
    },
    onSuccess: () => {
      addToast("Order placed", "success");
      onOrderCreated();
      onClose();
    },
    onError: (err: Error) => {
      addToast(err.message, "error");
    },
  });

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-border bg-card">
        <div>
          <h2 className="text-sm font-black uppercase tracking-tight text-foreground">
            New Manual Order
          </h2>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {isWaiterScoped && tableScope === "mine"
              ? "Your assigned tables"
              : "All hotel tables"}
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Table picker */}
      <div className="shrink-0 px-4 py-3 border-b border-border bg-card/50">
        <div className="flex items-center justify-between gap-2 mb-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            1. Select Table
          </label>
          {isWaiterScoped && (
            <div className="flex items-center bg-muted p-0.5 rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setTableScope("mine")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-colors",
                  tableScope === "mine"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                My Tables ({myTables.length})
              </button>
              <button
                type="button"
                onClick={() => setTableScope("all")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-colors",
                  tableScope === "all"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                All ({allTablesSorted.length})
              </button>
            </div>
          )}
        </div>
        {tablesLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading tables...
          </div>
        ) : visibleTables.length === 0 ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground font-bold">
              No tables assigned to your account.
            </p>
            {isWaiterScoped && allTablesSorted.length > 0 && (
              <button
                type="button"
                onClick={() => setTableScope("all")}
                className="text-[10px] font-black uppercase tracking-wider text-primary hover:underline"
              >
                Show all tables
              </button>
            )}
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {visibleTables.map((t) => {
              const isMine = assignedTableIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTableId(t.id)}
                  className={cn(
                    "shrink-0 min-w-[56px] px-3 py-2 rounded-lg border text-xs font-black transition-colors flex items-center justify-center gap-1.5",
                    selectedTableId === t.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-foreground border-border hover:border-primary/50"
                  )}
                >
                  {isWaiterScoped && tableScope === "all" && isMine && (
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full shrink-0",
                        selectedTableId === t.id ? "bg-primary-foreground" : "bg-primary"
                      )}
                      title="My Table"
                    />
                  )}
                  #{t.tableNumber}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Search & Categories */}
      <div className="shrink-0 px-4 pt-3 pb-2 space-y-2 border-b border-border">
        <div className="relative">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu items..."
            className="w-full bg-card border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
        </div>
        {categories.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                selectedCategoryId === "all"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-muted-foreground border-border"
              )}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={cn(
                  "shrink-0 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                  selectedCategoryId === cat.id
                    ? "bg-foreground text-background border-foreground"
                    : "bg-card text-muted-foreground border-border"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Menu List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {menuLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : filteredMenu.length === 0 ? (
          <p className="text-center text-xs text-muted-foreground py-12 font-bold uppercase tracking-widest">
            No menu items found
          </p>
        ) : (
          filteredMenu.map((item) => {
            const qty = cart[item.id] || 0;
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center justify-between p-3 rounded-lg border bg-card",
                  qty > 0 ? "border-primary/60" : "border-border"
                )}
              >
                <div className="min-w-0 pr-3">
                  <p className="text-sm font-bold text-foreground truncate">{item.name}</p>
                  <p className="text-xs font-mono font-bold text-muted-foreground">
                    {parseFloat(item.price).toFixed(2)} ETB
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {qty > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-foreground active:scale-95"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-6 text-center text-sm font-black tabular-nums">
                        {qty}
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => updateQty(item.id, 1)}
                    className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center active:scale-95"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Checkout Bar */}
      <div className="shrink-0 border-t border-border bg-card p-4 space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOrderType("cash")}
            className={cn(
              "flex-1 py-2 rounded-lg border text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5",
              orderType === "cash"
                ? "bg-foreground text-background border-foreground"
                : "bg-background text-muted-foreground border-border"
            )}
          >
            <Banknote className="w-3.5 h-3.5" /> Cash
          </button>
          <button
            type="button"
            onClick={() => setOrderType("digital")}
            className={cn(
              "flex-1 py-2 rounded-lg border text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5",
              orderType === "digital"
                ? "bg-foreground text-background border-foreground"
                : "bg-background text-muted-foreground border-border"
            )}
          >
            <Smartphone className="w-3.5 h-3.5" /> Telebirr / CBE
          </button>
        </div>

        <input
          type="tel"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          placeholder="Guest phone (optional)"
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
        />

        <button
          type="button"
          onClick={() => placeOrderMutation.mutate()}
          disabled={!selectedTableId || totalCount === 0 || placeOrderMutation.isPending}
          className="w-full bg-primary text-primary-foreground py-3.5 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all hover:opacity-90"
        >
          {placeOrderMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <ShoppingBag className="w-4 h-4" />
              Place Order ({totalCount}) · {subtotal.toFixed(2)} ETB
            </>
          )}
        </button>
      </div>
    </div>
  );
}
