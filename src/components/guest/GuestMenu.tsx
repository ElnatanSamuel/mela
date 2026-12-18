"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatCurrency, cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { useToastStore } from "@/lib/toast-store";
import { getFastingState } from "@/lib/fasting-calendar";
import { ItemModifierSheet } from "./ItemModifierSheet";
import { ItemDetailSheet } from "./ItemDetailSheet";
import GuestReceipt from "./GuestReceipt";
import type { PaymentAccount } from "@/lib/payment-accounts";
import {
  Search,
  Plus,
  Minus,
  ShoppingCart,
  Loader2,
  CheckCircle2,
  Clock,
  ChevronRight,
  X,
  Utensils,
  Flame,
  Leaf,
  Sparkles,
  Landmark,
  Copy,
  Check,
  Receipt,
  ArrowLeft,
} from "lucide-react";
import { ServiceRequestButton } from "./ServiceRequestButton";
import { motion, AnimatePresence } from "framer-motion";
import { getMenuTemplate, type MenuTemplateId } from "@/lib/menu-templates";

interface PromoCodeResult {
  valid: boolean;
  discount?: number;
  promoCode?: {
    id: string;
    code: string;
    discountType: string;
    discountValue: string;
  };
  error?: string;
}

interface GuestMenuProps {
  hotelId: string;
  hotelSlug?: string;
  tableId: string;
  hotelName: string;
  templateId?: MenuTemplateId;
  hasAssignedWaiter?: boolean;
  paymentAccounts?: PaymentAccount[];
}

interface TableOrderItem {
  name: string;
  quantity: number;
  unitPrice: string;
}

interface TableOrder {
  id: string;
  status: string;
  paymentStatus: string;
  orderType: string;
  totalAmount: string;
  createdAt: string;
  items: TableOrderItem[];
}

interface MenuItem {
  id: string;
  name: string;
  nameAm: string | null;
  description: string | null;
  descriptionAm: string | null;
  price: string;
  imageUrl?: string;
  isSpicy: boolean;
  isVegetarian: boolean;
  isDailySpecial: boolean;
  isAvailable: boolean;
  hasModifiers: boolean;
  categoryId: string;
  estimatedPrepTime: number | null;
  dietaryTagIds?: string[];
}

interface DietaryTag {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  isAllergen: boolean;
}

interface Category {
  id: string;
  name: string;
  nameAm: string | null;
}

interface ModifierSelection {
  id: string;
  name: string;
  priceDelta: number;
}

interface CartEntry {
  qty: number;
  modifiers: ModifierSelection[];
}

interface ComboItem {
  menuItemId: string;
  quantity: number;
  name: string;
  price: string;
  isAvailable?: boolean;
}

interface Combo {
  id: string;
  name: string;
  totalPrice: string;
  isAvailable?: boolean;
  items: ComboItem[];
  savings: number;
}

export default function GuestMenu({
  hotelId,
  hotelSlug,
  tableId,
  hotelName,
  templateId,
  hasAssignedWaiter = false,
  paymentAccounts = [],
}: GuestMenuProps) {
  const queryClient = useQueryClient();
  const tpl = getMenuTemplate(templateId);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string>("pending");
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [modifierItem, setModifierItem] = useState<MenuItem | null>(null);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeResult | null>(
    null,
  );
  const [promoError, setPromoError] = useState("");
  const [isPromoValidating, setIsPromoValidating] = useState(false);
  const [selectedTip, setSelectedTip] = useState<number>(0);
  const [customTipAmount, setCustomTipAmount] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintMessage, setComplaintMessage] = useState("");
  const [currentOrderTotal, setCurrentOrderTotal] = useState<string | null>(
    null,
  );
  const [currentOrderPaymentType, setCurrentOrderPaymentType] = useState<
    string | null
  >(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [activeDietaryFilter, setActiveDietaryFilter] = useState<string | null>(
    null,
  );
  const [showAccountsModal, setShowAccountsModal] = useState(false);
  const [copiedAccountId, setCopiedAccountId] = useState<string | null>(null);
  const [checkoutShowAccounts, setCheckoutShowAccounts] = useState(false);
  const [viewingReceiptOrderId, setViewingReceiptOrderId] = useState<string | null>(null);
  const [showTableOrdersModal, setShowTableOrdersModal] = useState(false);

  const handleCopyAccount = async (acc: PaymentAccount) => {
    try {
      await navigator.clipboard.writeText(acc.accountNumber);
      setCopiedAccountId(acc.id);
      useToastStore.getState().addToast(`Copied ${acc.provider} account`, "success");
      setTimeout(() => setCopiedAccountId(null), 1800);
    } catch {
      useToastStore.getState().addToast("Could not copy to clipboard", "error");
    }
  };

  const fasting = useMemo(() => getFastingState(), []);

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["guest-categories", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/categories?hotelId=${hotelId}`);
      return res.json();
    },
  });

  const { data: menuItems = [], isLoading } = useQuery<MenuItem[]>({
    queryKey: ["guest-menu", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/menu?hotelId=${hotelId}`);
      return res.json();
    },
  });

  const { data: combos = [] } = useQuery<Combo[]>({
    queryKey: ["guest-combos", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/combos?hotelId=${hotelId}`);
      return res.json();
    },
  });

  const { data: dietaryTags = [] } = useQuery<DietaryTag[]>({
    queryKey: ["guest-dietary-tags", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/dietary-tags?hotelId=${hotelId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: tableOrders = [] } = useQuery<TableOrder[]>({
    queryKey: ["guest-table-orders", hotelId, tableId],
    queryFn: async () => {
      const res = await fetch(
        `/api/guest/orders?hotelId=${encodeURIComponent(hotelId)}&tableId=${encodeURIComponent(tableId)}`,
      );
      if (!res.ok) return [];
      return res.json();
    },
    enabled: Boolean(hotelId && tableId && tableId !== "default"),
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (!tableId || tableId === "default") return;
    const channel = supabase
      .channel(`table-orders-${tableId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `table_id=eq.${tableId}`,
        },
        () => {
          queryClient.invalidateQueries({
            queryKey: ["guest-table-orders", hotelId, tableId],
          });
          queryClient.invalidateQueries({
            queryKey: ["guest-table-bill", hotelId, tableId],
          });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId, tableId, queryClient]);

  const [liveItems, setLiveItems] = useState<MenuItem[]>(menuItems);

  useEffect(() => {
    setLiveItems(menuItems);
  }, [menuItems]);

  const isComboAvailable = (combo: Combo) => {
    if (combo.isAvailable === false || combo.items.length === 0) return false;
    return combo.items.every((ci) => {
      const live = liveItems.find((m) => m.id === ci.menuItemId);
      return live ? live.isAvailable : ci.isAvailable !== false;
    });
  };

  const handleAddCombo = (combo: Combo) => {
    if (!isComboAvailable(combo)) return;
    const key = `combo:${combo.id}`;
    setCart((prev) => {
      const current = prev[key]?.qty || 0;
      return {
        ...prev,
        [key]: { qty: current + 1, modifiers: [] },
      };
    });
  };

  useEffect(() => {
    const channel = supabase
      .channel(`menu-items-${hotelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "menu_items",
          filter: `hotel_id=eq.${hotelId}`,
        },
        (payload) => {
          if (payload.eventType === "UPDATE") {
            const updated = payload.new as MenuItem;
            setLiveItems((prev) =>
              prev.map((item) =>
                item.id === updated.id ? { ...item, ...updated } : item,
              ),
            );
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId]);

  useEffect(() => {
    if (!activeOrderId) return;
    const channel = supabase
      .channel(`order-${activeOrderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${activeOrderId}`,
        },
        (payload) => {
          const nextStatus = payload.new.status;
          if (nextStatus === "completed" || nextStatus === "cancelled") {
            setActiveOrderId(null);
            setViewingReceiptOrderId(null);
            queryClient.invalidateQueries({
              queryKey: ["guest-table-orders", hotelId, tableId],
            });
            queryClient.invalidateQueries({
              queryKey: ["guest-table-bill", hotelId, tableId],
            });
          } else {
            setOrderStatus(nextStatus);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeOrderId]);

  const placeOrderMutation = useMutation({
    mutationFn: async (paymentMethod: "digital" | "cash") => {
      const orderPayload = {
        hotelId,
        tableId,
        cartItems: cart,
        orderType: paymentMethod,
        promoCodeId: appliedPromo?.promoCode?.id || null,
        discountAmount: appliedPromo?.discount?.toFixed(2) || "0",
        tipAmount: (hasAssignedWaiter && selectedTip > 0 ? selectedTip : 0).toFixed(2),
        customerPhone: customerPhone || undefined,
      };

      // Offline: queue order for later sync
      if (!navigator.onLine) {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const request = indexedDB.open("tona-offline", 1);
          request.onupgradeneeded = (e) => {
            const db = (e.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains("pendingOrders")) {
              db.createObjectStore("pendingOrders", {
                keyPath: "id",
                autoIncrement: true,
              });
            }
          };
          request.onsuccess = (e) =>
            resolve((e.target as IDBOpenDBRequest).result);
        });
        const tx = db.transaction("pendingOrders", "readwrite");
        tx.objectStore("pendingOrders").add({
          ...orderPayload,
          offlineQueuedAt: new Date().toISOString(),
          cartSnapshot: JSON.parse(JSON.stringify(cart)),
        });

        // Notify service worker to sync when online
        navigator.serviceWorker?.controller?.postMessage({
          type: "SYNC_ORDERS",
        });

        return {
          id: `offline-${Date.now()}`,
          status: "pending",
          totalAmount: cartSubtotal.toFixed(2),
          offline: true,
        };
      }

      const res = await fetch("/api/guest/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to place order");
      }
      return res.json();
    },
    onSuccess: async (data, paymentMethod) => {
      setCurrentOrderTotal(data.totalAmount);
      setCurrentOrderPaymentType(paymentMethod);
      setCheckoutShowAccounts(false);

      // Offline order — show pending state
      if (data.offline) {
        setActiveOrderId(data.id);
        setOrderStatus("pending");
        setCart({});
        setAppliedPromo(null);
        setPromoCodeInput("");
        setSelectedTip(0);
        setCustomTipAmount("");
        setCustomerPhone("");
        setIsCheckoutOpen(false);
        return;
      }

      queryClient.invalidateQueries({
        queryKey: ["guest-table-orders", hotelId, tableId],
      });
      setActiveOrderId(data.id);
      setOrderStatus(data.status);
      setCart({});
      setAppliedPromo(null);
      setPromoCodeInput("");
      setSelectedTip(0);
      setCustomTipAmount("");
      setCustomerPhone("");
      setIsCheckoutOpen(false);
    },
    onError: (error: Error) => {
      console.error("Place order failed:", error);
      useToastStore.getState().addToast(error.message || "Failed to place order. Please try again.", "error");
    },
  });

  const complaintMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotelId, message, tableId, orderId: activeOrderId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to submit complaint");
      }
      return res.json();
    },
    onSuccess: () => {
      setShowComplaintModal(false);
      setComplaintMessage("");
      useToastStore.getState().addToast("Feedback sent", "success");
    },
    onError: (error: Error) => {
      useToastStore.getState().addToast(error.message || "Failed to submit complaint", "error");
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async () => {
      if (!activeOrderId) throw new Error("No order to cancel");
      const res = await fetch(`/api/guest/orders/${activeOrderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotelId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to cancel order");
      }
      return res.json();
    },
    onSuccess: () => {
      setActiveOrderId(null);
      setOrderStatus("pending");
      setShowCancelConfirm(false);
      queryClient.invalidateQueries({
        queryKey: ["guest-table-orders", hotelId, tableId],
      });
    },
    onError: (error: Error) => {
      useToastStore.getState().addToast(error.message, "error");
      setShowCancelConfirm(false);
    },
  });

  const handleAddItem = (item: MenuItem) => {
    if (!item.isAvailable) return;
    if (item.hasModifiers) {
      setModifierItem(item);
      return;
    }
    setCart((prev) => {
      const current = prev[item.id]?.qty || 0;
      return { ...prev, [item.id]: { qty: current + 1, modifiers: [] } };
    });
  };

  const handleModifierConfirm = (selected: any[], addon: number) => {
    if (!modifierItem) return;
    const mapped = selected.map((m: any) => ({
      id: m.id,
      name: m.name,
      priceDelta: parseFloat(m.priceModifier || "0"),
    }));
    setCart((prev) => {
      const current = prev[modifierItem.id]?.qty || 0;
      return {
        ...prev,
        [modifierItem.id]: { qty: current + 1, modifiers: mapped },
      };
    });
    setModifierItem(null);
  };

  const updateCart = (id: string, delta: number) => {
    setCart((prev) => {
      const current = prev[id]?.qty || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const { [id]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: { ...prev[id], qty: next } };
    });
  };

  const cartItemCount = Object.values(cart).reduce((a, b) => a + b.qty, 0);

  const cartSubtotal = Object.entries(cart).reduce((total, [id, entry]) => {
    if (id.startsWith("combo:")) {
      const combo = combos.find((c) => c.id === id.slice(6));
      return total + parseFloat(combo?.totalPrice || "0") * entry.qty;
    }
    const item = liveItems.find((m) => m.id === id);
    const base = parseFloat(item?.price || "0") * entry.qty;
    const modifiers =
      entry.modifiers.reduce((s, m) => s + m.priceDelta, 0) * entry.qty;
    return total + base + modifiers;
  }, 0);

  const discountAmount = appliedPromo?.discount || 0;
  const effectiveTip = hasAssignedWaiter ? selectedTip : 0;
  const cartTotal = Math.max(0, cartSubtotal - discountAmount + effectiveTip);

  const sortedItems = useMemo(() => {
    if (!fasting.isFastingDay) return liveItems;
    return [...liveItems].sort((a, b) => {
      if (a.isVegetarian && !b.isVegetarian) return -1;
      if (!a.isVegetarian && b.isVegetarian) return 1;
      return 0;
    });
  }, [liveItems, fasting.isFastingDay]);

  const filteredItems = sortedItems
    .filter(
      (item) =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.nameAm &&
          item.nameAm.toLowerCase().includes(search.toLowerCase())),
    )
    .filter(
      (item) => activeCategory === "all" || item.categoryId === activeCategory,
    )
    .filter(
      (item) =>
        !activeDietaryFilter ||
        (item.dietaryTagIds &&
          item.dietaryTagIds.includes(activeDietaryFilter)),
    );

  const groupedItems = categories
    .map((cat) => ({
      ...cat,
      items: filteredItems.filter((item) => item.categoryId === cat.id),
    }))
    .filter((group) => group.items.length > 0 || activeCategory === group.id);

  const accountsModal = showAccountsModal ? (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setShowAccountsModal(false)}
    >
      <div
        className={cn(
          "w-full sm:max-w-md rounded-t-[28px] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[80vh] flex flex-col",
          tpl.sheetBg,
          tpl.headerBorder,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={cn(
            "px-5 py-4 border-b flex items-center justify-between gap-3",
            tpl.dividerClass,
          )}
        >
          <div className="flex items-center gap-2.5">
            <Landmark className={cn("w-4 h-4", tpl.textPrimary)} />
            <h3
              className={cn(
                "text-base font-black uppercase tracking-tight",
                tpl.textPrimary,
              )}
            >
              Payment Accounts
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAccountsModal(false)}
            aria-label="Close accounts"
            className={cn(
              "w-8 h-8 rounded-full border flex items-center justify-center",
              tpl.sheetSurface,
              tpl.textMuted,
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-2.5">
          {paymentAccounts.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Landmark className="w-8 h-8 mx-auto opacity-30" />
              <p className={cn("text-xs font-medium", tpl.textMuted)}>
                No payment accounts configured yet. Please ask your waiter or pay at the counter.
              </p>
            </div>
          ) : (
            <>
              <p className={cn("text-[11px] font-medium mb-2", tpl.textMuted)}>
                Tap any account to copy the number
              </p>
              {paymentAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleCopyAccount(acc)}
                  className={cn(
                    "w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-colors active:scale-[0.99]",
                    tpl.sheetSurface,
                  )}
                >
                  <div className="min-w-0">
                    <p className={cn("text-xs font-black", tpl.textPrimary)}>
                      {acc.provider}
                    </p>
                    <p className={cn("text-xs truncate", tpl.textMuted)}>
                      {acc.accountName}
                    </p>
                    <p
                      className={cn(
                        "text-sm font-mono font-bold mt-1 tabular-nums",
                        tpl.textPrimary,
                      )}
                    >
                      {acc.accountNumber}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider shrink-0",
                      tpl.badgeClass,
                    )}
                  >
                    {copiedAccountId === acc.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  ) : null;

  // --- Receipt / Bill View (combined for all active orders on the table) ---
  if (viewingReceiptOrderId) {
    return (
      <GuestReceipt
        hotelId={hotelId}
        tableId={tableId}
        onBack={() => setViewingReceiptOrderId(null)}
      />
    );
  }

  // --- Order Tracking View ---
  if (activeOrderId) {
    const steps = [
      { id: "pending", label: "Order Placed", sub: "We received your order" },
      {
        id: "preparing",
        label: "Being Prepared",
        sub: "The kitchen is cooking",
      },
      { id: "served", label: "Ready", sub: "Enjoy your meal" },
    ];
    const currentStepIdx =
      orderStatus === "pending" ? 0 : orderStatus === "preparing" ? 1 : 2;

    return (
      <div className="px-4 py-12">
        <div className="max-w-sm mx-auto text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={cn(
              "w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6",
              tpl.cartBarClass,
            )}
          >
            <CheckCircle2 className="w-10 h-10" />
          </motion.div>

          <h2 className={cn("text-2xl font-black uppercase tracking-tight mb-2", tpl.textPrimary)}>
            {orderStatus === "served" ? "Order Ready!" : "Order Placed"}
          </h2>
          <p className={cn("text-sm mb-10", tpl.textMuted)}>
            {orderStatus === "served"
              ? "Your food is ready to enjoy"
              : "Sit tight, we're working on it"}
          </p>

          <div className="space-y-0 mb-10 text-left">
            {steps.map((step, idx) => {
              const isCompleted =
                idx < currentStepIdx || orderStatus === "served";
              const isActive = idx === currentStepIdx;
              return (
                <div key={step.id} className="flex items-start gap-4 relative">
                  {idx < steps.length - 1 && (
                    <div className="absolute left-[15px] top-8 w-[2px] h-8">
                      <div
                        className={cn(
                          "w-full h-full transition-colors duration-500",
                          isCompleted ? tpl.cartBarClass : "bg-current opacity-15",
                        )}
                      />
                    </div>
                  )}
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-500 z-10",
                      isCompleted || isActive
                        ? tpl.cartBarClass
                        : cn("border", tpl.sheetSurface, tpl.textMuted),
                    )}
                  >
                    {isCompleted && <CheckCircle2 className="w-4 h-4" />}
                    {isActive && !isCompleted && (
                      <div className="w-2 h-2 bg-current rounded-full animate-pulse" />
                    )}
                  </div>
                  <div className="pb-8 pt-1">
                    <p
                      className={cn(
                        "text-sm font-bold transition-colors",
                        isCompleted || isActive
                          ? tpl.textPrimary
                          : cn(tpl.textMuted, "opacity-45"),
                      )}
                    >
                      {step.label}
                    </p>
                    <p
                      className={cn(
                        "text-xs transition-colors",
                        isCompleted || isActive
                          ? tpl.textMuted
                          : cn(tpl.textMuted, "opacity-35"),
                      )}
                    >
                      {step.sub}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {paymentAccounts.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAccountsModal(true)}
                className={cn(
                  "w-full border py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform flex items-center justify-center gap-2",
                  tpl.sheetSurface,
                  tpl.textPrimary,
                )}
              >
                <Landmark className="w-4 h-4" />
                Payment Accounts
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewingReceiptOrderId(activeOrderId)}
              className={cn(
                "w-full border py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform flex items-center justify-center gap-2",
                tpl.sheetSurface,
                tpl.textPrimary,
              )}
            >
              <Receipt className="w-4 h-4" />
              View Bill
            </button>
            <button
              type="button"
              onClick={() => setActiveOrderId(null)}
              className={cn(
                "w-full py-4 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform",
                tpl.cartBarClass,
              )}
            >
              Order Again
            </button>
          </div>
          {orderStatus === "pending" && (
            <button
              onClick={() => setShowCancelConfirm(true)}
              className="w-full bg-red-500/10 text-red-500 border border-red-500/30 py-3 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform mt-2"
            >
              Cancel Order
            </button>
          )}
          <button
            onClick={() => setShowComplaintModal(true)}
            className={cn("w-full py-3 text-xs font-bold uppercase tracking-widest mt-2", tpl.textMuted)}
          >
            Report an Issue
          </button>

          {showComplaintModal && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowComplaintModal(false)}
            >
              <div
                className={cn("rounded-3xl border w-full max-w-md p-6 shadow-xl text-left", tpl.sheetBg, tpl.headerBorder)}
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className={cn("text-lg font-black uppercase tracking-tight mb-4", tpl.textPrimary)}>
                  What went wrong?
                </h3>
                <textarea
                  value={complaintMessage}
                  onChange={(e) => setComplaintMessage(e.target.value)}
                  placeholder="Tell us about your experience..."
                  className={cn("w-full border rounded-2xl px-4 py-3 text-sm focus:outline-none resize-none h-28", tpl.inputBg)}
                  autoFocus
                />
                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => {
                      if (complaintMessage.trim())
                        complaintMutation.mutate(complaintMessage);
                    }}
                    disabled={
                      !complaintMessage.trim() || complaintMutation.isPending
                    }
                    className="flex-1 py-3 bg-red-500 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-red-600 transition-all disabled:opacity-50"
                  >
                    {complaintMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                    ) : (
                      "Submit"
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setShowComplaintModal(false);
                      setComplaintMessage("");
                    }}
                    className={cn("flex-1 py-3 border text-xs font-bold uppercase tracking-widest rounded-xl", tpl.sheetSurface, tpl.textMuted)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {showCancelConfirm && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowCancelConfirm(false)}
            >
              <div
                className={cn("rounded-3xl border w-full max-w-md p-6 shadow-xl text-left", tpl.sheetBg, tpl.headerBorder)}
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className={cn("text-lg font-black uppercase tracking-tight mb-2", tpl.textPrimary)}>
                  Cancel Order?
                </h3>
                <p className={cn("text-sm mb-6", tpl.textMuted)}>
                  Are you sure you want to cancel this order? This cannot be
                  undone.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => cancelOrderMutation.mutate()}
                    disabled={cancelOrderMutation.isPending}
                    className="flex-1 py-3 bg-red-500 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-red-600 transition-all disabled:opacity-50"
                  >
                    {cancelOrderMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                    ) : (
                      "Yes, Cancel"
                    )}
                  </button>
                  <button
                    onClick={() => setShowCancelConfirm(false)}
                    className={cn("flex-1 py-3 border text-xs font-bold uppercase tracking-widest rounded-xl", tpl.sheetSurface, tpl.textMuted)}
                  >
                    Keep Order
                  </button>
                </div>
              </div>
            </div>
          )}
          {accountsModal}
        </div>
      </div>
    );
  }

  // --- Loading ---
  if (isLoading) {
    return (
      <div className="px-4 py-8 space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-32 bg-current/10 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  // --- Main Menu ---
  const featuredWithPhotos = liveItems
    .filter((i) => i.isAvailable && i.imageUrl)
    .slice(0, 4);

  return (
    <div className="pb-28">
      {/* Sticky Search & Section Tabs */}
      <div
        className={cn(
          "sticky top-0 z-30 backdrop-blur-sm border-b -mx-4 px-4 pt-3 pb-0 mb-6",
          tpl.stickyBg,
        )}
      >
        {/* Top Quick Actions: Accounts + Active Table Orders & Bill */}
        <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowAccountsModal(true)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer",
              tpl.sheetSurface,
              tpl.textPrimary,
            )}
          >
            <Landmark className="w-3.5 h-3.5" />
            Accounts
          </button>

          {tableOrders.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (tableOrders.length === 1) {
                    const o = tableOrders[0];
                    setActiveOrderId(o.id);
                    setOrderStatus(o.status);
                    setCurrentOrderTotal(o.totalAmount);
                    setCurrentOrderPaymentType(o.orderType);
                  } else {
                    setShowTableOrdersModal(true);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer",
                  tpl.cartBarClass,
                )}
              >
                <Clock className="w-3.5 h-3.5" />
                Orders ({tableOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setViewingReceiptOrderId(tableOrders[0].id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer",
                  tpl.sheetSurface,
                  tpl.textPrimary,
                )}
              >
                <Receipt className="w-3.5 h-3.5" />
                Bill
              </button>
            </div>
          )}
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
          <input
            type="text"
            placeholder="Search dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(
              "w-full border rounded-lg py-2 pl-10 pr-3 text-sm focus:outline-none transition-colors",
              tpl.inputBg,
            )}
          />
        </div>

        {/* Category Tabs */}
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide pb-2.5">
          <button
            onClick={() => setActiveCategory("all")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer",
              activeCategory === "all"
                ? tpl.stepperClass
                : cn("opacity-65 hover:opacity-100", tpl.textMuted),
            )}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer",
                activeCategory === cat.id
                  ? tpl.stepperClass
                  : cn("opacity-65 hover:opacity-100", tpl.textMuted),
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Fasting Banner */}
      {fasting.isFastingDay && (
        <div className="mb-6 bg-amber-500/10 border border-amber-500/30 border-l-4 border-l-amber-500 rounded-lg px-4 py-3 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <p className="text-xs font-semibold">
            የጾም ቀን — {fasting.seasonName}. Vegetarian options shown first.
          </p>
        </div>
      )}

      {/* Dietary Filter Pills */}
      {dietaryTags.length > 0 && (
        <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          <button
            onClick={() => setActiveDietaryFilter(null)}
            className={cn(
              "px-3 py-1 rounded-md text-[11px] font-semibold transition-colors shrink-0 border cursor-pointer",
              activeDietaryFilter === null
                ? tpl.stepperClass + " border-transparent"
                : cn("border-current/20 opacity-75 hover:opacity-100", tpl.textPrimary),
            )}
          >
            All Dietary
          </button>
          {dietaryTags.map((tag) => (
            <button
              key={tag.id}
              onClick={() =>
                setActiveDietaryFilter(
                  activeDietaryFilter === tag.id ? null : tag.id,
                )
              }
              className={cn(
                "px-3 py-1 rounded-md text-[11px] font-semibold transition-colors shrink-0 border flex items-center gap-1 cursor-pointer",
                activeDietaryFilter === tag.id
                  ? tpl.stepperClass + " border-transparent"
                  : tag.isAllergen
                    ? "bg-red-500/10 text-red-500 border-red-500/30"
                    : cn("border-current/20 opacity-75 hover:opacity-100", tpl.textPrimary),
              )}
            >
              {tag.icon} {tag.name}
            </button>
          ))}
        </div>
      )}

      {/* Meal Deals */}
      {combos.length > 0 && !search && activeCategory === "all" && (
        <section className="mb-8">
          <div className={cn("pb-1.5 mb-2 border-b flex items-baseline justify-between", tpl.dividerClass)}>
            <h2 className={tpl.sectionTitleClass}>Meal Deals</h2>
            <span className={cn("text-[10px] font-medium tabular-nums", tpl.textMuted)}>
              {combos.length}
            </span>
          </div>
          <div className={cn("divide-y", tpl.dividerClass)}>
            {combos.map((combo) => {
              const available = isComboAvailable(combo);
              const comboKey = `combo:${combo.id}`;
              const comboEntry = cart[comboKey];
              return (
                <div
                  key={combo.id}
                  className={cn("py-3 transition-opacity", !available && "opacity-45")}
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h3 className={cn("font-bold text-[15px] leading-snug", tpl.textPrimary)}>
                        {combo.name}
                      </h3>
                      {!available ? (
                        <span className="bg-red-500/15 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0">
                          Unavailable
                        </span>
                      ) : (
                        combo.savings > 0 && (
                          <span className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0">
                            Save {formatCurrency(combo.savings.toString())}
                          </span>
                        )
                      )}
                    </div>

                    <span className={cn("hidden sm:inline-block flex-1 min-w-[16px] mb-1", tpl.leaderClass)} />

                    <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                      <span className={cn("text-[15px] tabular-nums whitespace-nowrap", tpl.priceClass)}>
                        {formatCurrency(combo.totalPrice)}
                      </span>
                      {comboEntry ? (
                        <div
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-1 py-0.5",
                            tpl.stepperClass,
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => updateCart(comboKey, -1)}
                            className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 cursor-pointer"
                            aria-label="Decrease combo quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold w-4 text-center tabular-nums">
                            {comboEntry.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAddCombo(combo)}
                            disabled={!available}
                            className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 cursor-pointer disabled:opacity-40"
                            aria-label="Increase combo quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddCombo(combo)}
                          disabled={!available}
                          aria-label={`Add ${combo.name}`}
                          className={cn(
                            "w-7 h-7 rounded flex items-center justify-center text-xs font-bold transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                            tpl.addBtnClass,
                          )}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className={cn("text-xs leading-relaxed mt-1", tpl.textMuted)}>
                    {combo.items.map((item) => `${item.quantity}× ${item.name}`).join(" · ")}
                  </p>

                  <div className="flex sm:hidden items-center justify-between gap-2 mt-2.5">
                    <span className={cn("text-sm font-bold tabular-nums whitespace-nowrap", tpl.priceClass)}>
                      {formatCurrency(combo.totalPrice)}
                    </span>
                    {comboEntry ? (
                      <div
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md px-1.5 py-1",
                          tpl.stepperClass,
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => updateCart(comboKey, -1)}
                          className="w-6 h-6 flex items-center justify-center rounded hover:opacity-80 cursor-pointer"
                          aria-label="Decrease combo quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold w-5 text-center tabular-nums">
                          {comboEntry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddCombo(combo)}
                          disabled={!available}
                          className="w-6 h-6 flex items-center justify-center rounded hover:opacity-80 cursor-pointer disabled:opacity-40"
                          aria-label="Increase combo quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddCombo(combo)}
                        disabled={!available}
                        className={cn(
                          "h-8 px-3 rounded-md flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                          tpl.addBtnClass,
                        )}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Menu Sections (Layout adapts to selected template) */}
      <div className="space-y-9">
        {groupedItems.map((group) => {
          const renderItemControl = (item: MenuItem, isUnavailable: boolean, pill = false) =>
            cart[item.id] ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "inline-flex items-center gap-1 px-1.5 py-0.5",
                  pill ? "rounded-full" : "rounded-md",
                  tpl.stepperClass,
                )}
              >
                <button
                  onClick={() => updateCart(item.id, -1)}
                  className="w-6 h-6 flex items-center justify-center rounded hover:opacity-80 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-bold w-4 text-center tabular-nums">
                  {cart[item.id].qty}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddItem(item);
                  }}
                  className="w-6 h-6 flex items-center justify-center rounded hover:opacity-80 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddItem(item);
                }}
                disabled={isUnavailable}
                aria-label={`Add ${item.name}`}
                className={cn(
                  "h-8 px-3 flex items-center justify-center gap-1 text-xs font-bold transition-colors disabled:opacity-30 cursor-pointer",
                  pill ? "rounded-full" : "rounded-md",
                  tpl.addBtnClass,
                )}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            );

          const renderBadges = (item: MenuItem, isUnavailable: boolean) => (
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {item.isDailySpecial && (
                <span className={cn("px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider", tpl.badgeClass)}>
                  Special
                </span>
              )}
              {isUnavailable && (
                <span className="text-[10px] font-semibold text-red-500">Sold out</span>
              )}
              {item.isVegetarian && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Leaf className="w-2.5 h-2.5" /> Veg
                </span>
              )}
              {item.isSpicy && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-red-500">
                  <Flame className="w-2.5 h-2.5" /> Spicy
                </span>
              )}
              {item.dietaryTagIds?.map((tagId) => {
                const tag = dietaryTags.find((t) => t.id === tagId);
                if (!tag) return null;
                return (
                  <span
                    key={tag.id}
                    className={cn(
                      "text-[10px] font-medium",
                      tag.isAllergen ? "text-red-500" : tpl.textMuted,
                    )}
                  >
                    {tag.icon} {tag.name}
                  </span>
                );
              })}
              {item.estimatedPrepTime && (
                <span className={cn("inline-flex items-center gap-0.5 text-[10px] tabular-nums", tpl.textMuted)}>
                  <Clock className="w-2.5 h-2.5" />
                  {item.estimatedPrepTime}m
                </span>
              )}
            </div>
          );

          return (
            <section key={group.id}>
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className={tpl.sectionTitleClass}>{group.name}</h2>
              </div>

              {/* 1. Photo Cards Layout */}
              {tpl.layout === "photo_cards" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {group.items.map((item) => {
                    const isUnavailable = !item.isAvailable;
                    return (
                      <div
                        key={item.id}
                        onClick={() => !isUnavailable && setDetailItem(item)}
                        className={cn(
                          "rounded-2xl border overflow-hidden flex flex-col justify-between transition-all",
                          tpl.sheetSurface,
                          isUnavailable ? "opacity-40" : "cursor-pointer hover:shadow-md",
                        )}
                      >
                        <div>
                          {item.imageUrl ? (
                            <div className="relative h-40 w-full overflow-hidden">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={cn(
                                  "absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full text-xs font-black tabular-nums shadow-sm",
                                  tpl.cartBarClass,
                                )}
                              >
                                {formatCurrency(item.price)}
                              </span>
                            </div>
                          ) : null}
                          <div className="p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className={cn("font-bold text-[15px] leading-snug", tpl.textPrimary)}>
                                  {item.name}
                                </h3>
                                {item.nameAm && (
                                  <p className={cn("text-xs mt-0.5", tpl.textMuted)}>{item.nameAm}</p>
                                )}
                              </div>
                              {!item.imageUrl && (
                                <span className={cn("text-sm tabular-nums shrink-0", tpl.priceClass)}>
                                  {formatCurrency(item.price)}
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className={cn("text-xs leading-relaxed line-clamp-2 mt-1.5", tpl.textMuted)}>
                                {item.description}
                              </p>
                            )}
                            {renderBadges(item, isUnavailable)}
                          </div>
                        </div>
                        <div className={cn("px-3.5 py-2.5 border-t flex items-center justify-end", tpl.dividerClass)}>
                          {renderItemControl(item, isUnavailable, true)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 2. Compact 2-Column Grid Layout */}
              {tpl.layout === "compact_grid" && (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {group.items.map((item) => {
                    const isUnavailable = !item.isAvailable;
                    return (
                      <div
                        key={item.id}
                        onClick={() => !isUnavailable && setDetailItem(item)}
                        className={cn(
                          "rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition-opacity",
                          tpl.sheetSurface,
                          isUnavailable ? "opacity-40" : "cursor-pointer",
                        )}
                      >
                        <div className="space-y-1.5">
                          {item.imageUrl && (
                            <div className={cn("h-24 w-full rounded-lg overflow-hidden border", tpl.dividerClass)}>
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <h3 className={cn("font-bold text-sm leading-tight line-clamp-2", tpl.textPrimary)}>
                            {item.name}
                          </h3>
                          {item.description && (
                            <p className={cn("text-[11px] leading-snug line-clamp-2", tpl.textMuted)}>
                              {item.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-current/10">
                          <span className={cn("text-xs font-black tabular-nums", tpl.priceClass)}>
                            {formatCurrency(item.price)}
                          </span>
                          {cart[item.id] ? (
                            renderItemControl(item, isUnavailable)
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddItem(item);
                              }}
                              disabled={isUnavailable}
                              aria-label={`Add ${item.name}`}
                              className={cn(
                                "w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold transition-colors disabled:opacity-30 cursor-pointer shrink-0",
                                tpl.addBtnClass,
                              )}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 3. Editorial Rows Layout */}
              {tpl.layout === "editorial_rows" && (
                <div className="space-y-3">
                  {group.items.map((item) => {
                    const isUnavailable = !item.isAvailable;
                    return (
                      <div
                        key={item.id}
                        onClick={() => !isUnavailable && setDetailItem(item)}
                        className={cn(
                          "rounded-2xl border p-4 flex items-stretch justify-between gap-3.5 transition-opacity",
                          tpl.sheetSurface,
                          isUnavailable ? "opacity-40" : "cursor-pointer",
                        )}
                      >
                        <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className={cn("font-black text-base leading-snug", tpl.textPrimary)}>
                                {item.name}
                              </h3>
                              {item.nameAm && (
                                <span className={cn("text-xs", tpl.textMuted)}>{item.nameAm}</span>
                              )}
                            </div>
                            {item.description && (
                              <p className={cn("text-xs leading-relaxed line-clamp-2 mt-1", tpl.textMuted)}>
                                {item.description}
                              </p>
                            )}
                            {renderBadges(item, isUnavailable)}
                          </div>
                          <div className="flex items-center gap-3 pt-1">
                            <span className={cn("px-2.5 py-0.5 rounded-md text-xs font-black tabular-nums", tpl.badgeClass)}>
                              {formatCurrency(item.price)}
                            </span>
                            {renderItemControl(item, isUnavailable, true)}
                          </div>
                        </div>
                        {item.imageUrl && (
                          <div className={cn("w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden shrink-0 border self-center", tpl.dividerClass)}>
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 4. Dark Board Layout */}
              {tpl.layout === "dark_board" && (
                <div className="space-y-2.5">
                  {group.items.map((item) => {
                    const isUnavailable = !item.isAvailable;
                    return (
                      <div
                        key={item.id}
                        onClick={() => !isUnavailable && setDetailItem(item)}
                        className={cn(
                          "rounded-xl border border-l-4 p-3.5 flex items-center justify-between gap-3 transition-opacity",
                          tpl.sheetSurface,
                          isUnavailable ? "opacity-40" : "cursor-pointer",
                        )}
                      >
                        {item.imageUrl && (
                          <div className={cn("w-14 h-14 rounded-lg overflow-hidden shrink-0 border", tpl.dividerClass)}>
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className={cn("font-bold text-[15px] truncate", tpl.textPrimary)}>
                              {item.name}
                            </h3>
                            <span className={cn("text-sm font-black tabular-nums shrink-0", tpl.priceClass)}>
                              {formatCurrency(item.price)}
                            </span>
                          </div>
                          {item.description && (
                            <p className={cn("text-xs line-clamp-1 mt-0.5", tpl.textMuted)}>
                              {item.description}
                            </p>
                          )}
                          {renderBadges(item, isUnavailable)}
                        </div>
                        <div className="shrink-0">
                          {renderItemControl(item, isUnavailable)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. Classic List Layout (Dotted Leaders) */}
              {tpl.layout === "classic_list" && (
                <div className={cn("divide-y", tpl.dividerClass)}>
                  {group.items.map((item) => {
                    const isUnavailable = !item.isAvailable;
                    return (
                      <div
                        key={item.id}
                        onClick={() => !isUnavailable && setDetailItem(item)}
                        className={cn(
                          "py-3 transition-opacity flex items-start gap-3",
                          isUnavailable ? "opacity-40" : "cursor-pointer",
                        )}
                      >
                        {item.imageUrl && (
                          <div className={cn("w-16 h-16 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 border", tpl.dividerClass)}>
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                              <h3 className={cn("font-bold text-[15px] leading-snug", tpl.textPrimary)}>
                                {item.name}
                              </h3>
                              {item.nameAm && (
                                <span className={cn("text-xs", tpl.textMuted)}>
                                  {item.nameAm}
                                </span>
                              )}
                            </div>

                            <span className={cn("hidden sm:inline-block flex-1 min-w-[16px] mb-1", tpl.leaderClass)} />

                            <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                              <span className={cn("text-[15px] tabular-nums whitespace-nowrap", tpl.priceClass)}>
                                {formatCurrency(item.price)}
                              </span>
                              {renderItemControl(item, isUnavailable)}
                            </div>
                          </div>

                          {(item.description ||
                            item.isDailySpecial ||
                            item.isVegetarian ||
                            item.isSpicy ||
                            item.estimatedPrepTime ||
                            (item.dietaryTagIds && item.dietaryTagIds.length > 0)) && (
                            <div className="mt-1 sm:pr-16">
                              {item.description && (
                                <p className={cn("text-xs leading-relaxed line-clamp-2", tpl.textMuted)}>
                                  {item.description}
                                </p>
                              )}
                              {renderBadges(item, isUnavailable)}
                            </div>
                          )}

                          <div className="flex sm:hidden items-center justify-between gap-2 mt-2.5">
                            <span className={cn("text-sm font-bold tabular-nums whitespace-nowrap", tpl.priceClass)}>
                              {formatCurrency(item.price)}
                            </span>
                            {renderItemControl(item, isUnavailable)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Empty State */}
      {groupedItems.length === 0 && !isLoading && (
        <div className={cn("py-16 text-center border border-dashed rounded-xl", tpl.dividerClass)}>
          <Utensils className="w-9 h-9 opacity-30 mx-auto mb-2.5" />
          <p className={cn("text-sm font-bold", tpl.textPrimary)}>No dishes found</p>
          <p className={cn("text-xs mt-1", tpl.textMuted)}>
            Try a different search or category
          </p>
        </div>
      )}

      {/* Floating Cart */}
      <AnimatePresence>
        {cartItemCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-4 inset-x-4 z-[60] max-w-2xl mx-auto"
          >
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className={cn(
                "w-full py-3.5 px-5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-between active:scale-[0.99] transition-transform cursor-pointer",
                tpl.cartBarClass,
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 bg-black/15 rounded-lg flex items-center justify-center relative">
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-white text-stone-900 rounded-full text-[9px] font-black flex items-center justify-center tabular-nums">
                    {cartItemCount}
                  </span>
                </div>
                <span>View Order</span>
              </div>
              <span className="text-sm font-bold tabular-nums">
                {formatCurrency(cartSubtotal.toString())}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Checkout Drawer */}
      <AnimatePresence>
        {isCheckoutOpen && (
          <div
            className="fixed inset-0 z-[100]"
            onClick={() => {
              setIsCheckoutOpen(false);
              setCheckoutShowAccounts(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "absolute bottom-0 left-0 right-0 w-full max-w-2xl mx-auto rounded-t-[28px] max-h-[88vh] flex flex-col overflow-hidden overflow-x-hidden border-t shadow-2xl",
                tpl.sheetBg,
                tpl.headerBorder,
              )}
            >
              {/* Handle & Sticky Header */}
              <div className={cn("shrink-0 border-b", tpl.dividerClass)}>
                <div className="flex justify-center pt-3 pb-1.5">
                  <div className="w-10 h-1 rounded-full bg-current opacity-20" />
                </div>
                <div className="px-4 sm:px-5 pb-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <h3
                      className={cn(
                        "text-lg font-black uppercase tracking-tight truncate",
                        tpl.textPrimary,
                      )}
                    >
                      Your Order
                    </h3>
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest shrink-0",
                        tpl.badgeClass,
                      )}
                    >
                      {cartItemCount} {cartItemCount === 1 ? "item" : "items"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCheckoutOpen(false);
                      setCheckoutShowAccounts(false);
                    }}
                    aria-label="Close order sheet"
                    className={cn(
                      "w-8 h-8 rounded-full border flex items-center justify-center transition-opacity hover:opacity-80",
                      tpl.sheetSurface,
                      tpl.textMuted,
                    )}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="px-4 sm:px-5 py-4 flex-1 overflow-y-auto overflow-x-hidden space-y-5">
                {/* Items */}
                <div
                  className={cn(
                    "rounded-2xl border divide-y overflow-hidden",
                    tpl.sheetSurface,
                    tpl.dividerClass,
                  )}
                >
                  {Object.entries(cart).map(([id, entry]) => {
                    const isCombo = id.startsWith("combo:");
                    const combo = isCombo
                      ? combos.find((c) => c.id === id.slice(6))
                      : null;
                    const item = !isCombo
                      ? liveItems.find((m) => m.id === id)
                      : null;
                    const displayName = isCombo ? combo?.name : item?.name;
                    const subNames = isCombo
                      ? combo?.items.map((ci) => `${ci.quantity}× ${ci.name}`).join(" · ")
                      : entry.modifiers.map((m) => m.name).join(", ");
                    const itemTotal = isCombo
                      ? parseFloat(combo?.totalPrice || "0") * entry.qty
                      : parseFloat(item?.price || "0") * entry.qty +
                        entry.modifiers.reduce((s, m) => s + m.priceDelta, 0) *
                          entry.qty;
                    return (
                      <div
                        key={id}
                        className="flex items-center gap-3 p-3.5"
                      >
                        {item?.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-11 h-11 rounded-xl object-cover shrink-0 border border-black/5"
                          />
                        ) : (
                          <div
                            className={cn(
                              "w-11 h-11 rounded-xl flex items-center justify-center text-xs font-black shrink-0",
                              tpl.badgeClass,
                            )}
                          >
                            {entry.qty}x
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p
                            className={cn(
                              "text-sm font-bold truncate",
                              tpl.textPrimary,
                            )}
                          >
                            {displayName}
                          </p>
                          {subNames && (
                            <p
                              className={cn(
                                "text-[11px] truncate mt-0.5",
                                tpl.textMuted,
                              )}
                            >
                              {subNames}
                            </p>
                          )}
                          <p
                            className={cn(
                              "text-xs font-black tabular-nums mt-0.5",
                              tpl.priceClass,
                            )}
                          >
                            {formatCurrency(itemTotal.toString())}
                          </p>
                        </div>
                        <div
                          className={cn(
                            "flex items-center gap-1 rounded-xl p-1 shrink-0",
                            tpl.stepperClass,
                          )}
                        >
                          <button
                            type="button"
                            aria-label={`Decrease ${displayName || "item"}`}
                            onClick={() => {
                              if (cartItemCount === 1 && entry.qty === 1) {
                                setIsCheckoutOpen(false);
                              }
                              updateCart(id, -1);
                            }}
                            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/10 active:scale-95 transition-transform"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-black tabular-nums">
                            {entry.qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${item?.name || "item"}`}
                            onClick={() => updateCart(id, 1)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/10 active:scale-95 transition-transform"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Phone & Promo */}
                <div className="space-y-3">
                  <div>
                    <label
                      className={cn(
                        "text-[10px] font-black uppercase tracking-widest block mb-1.5",
                        tpl.textMuted,
                      )}
                    >
                      Phone (for loyalty)
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+251 9XX XXX XXX"
                      className={cn(
                        "w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none transition-colors",
                        tpl.inputBg,
                      )}
                    />
                  </div>

                  <div>
                    <div className="flex gap-2 min-w-0">
                      <input
                        type="text"
                        value={promoCodeInput}
                        onChange={(e) => {
                          setPromoCodeInput(e.target.value.toUpperCase());
                          setAppliedPromo(null);
                          setPromoError("");
                        }}
                        placeholder="Promo Code"
                        className={cn(
                          "flex-1 min-w-0 border rounded-xl px-3.5 py-2.5 text-sm font-bold uppercase tracking-wider focus:outline-none transition-colors",
                          tpl.inputBg,
                        )}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!promoCodeInput.trim()) return;
                          setIsPromoValidating(true);
                          try {
                            const res = await fetch(
                              "/api/promo-codes/validate",
                              {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  hotelId,
                                  code: promoCodeInput.trim(),
                                  orderAmount: cartSubtotal.toString(),
                                }),
                              },
                            );
                            const data = await res.json();
                            if (data.valid) setAppliedPromo(data);
                            else setPromoError(data.error || "Invalid code");
                          } catch {
                            setPromoError("Failed");
                          }
                          setIsPromoValidating(false);
                        }}
                        disabled={isPromoValidating || !promoCodeInput.trim()}
                        className={cn(
                          "px-5 rounded-xl text-xs font-black uppercase tracking-widest disabled:opacity-40 transition-opacity",
                          tpl.cartBarClass,
                        )}
                      >
                        {isPromoValidating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          "Apply"
                        )}
                      </button>
                    </div>
                    {promoError && (
                      <p className="text-[11px] font-bold text-red-500 mt-1.5">
                        {promoError}
                      </p>
                    )}
                    {appliedPromo && (
                      <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2 mt-2">
                        <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                          Applied: {appliedPromo.promoCode?.code}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                            -{formatCurrency(appliedPromo.discount!.toString())}
                          </span>
                          <button
                            type="button"
                            aria-label="Remove promo code"
                            onClick={() => {
                              setAppliedPromo(null);
                              setPromoCodeInput("");
                            }}
                            className="text-emerald-600/70 hover:text-emerald-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tip (only for tables with an assigned waiter) */}
                {hasAssignedWaiter && (
                  <div>
                    <label
                      className={cn(
                        "text-[10px] font-black uppercase tracking-widest block mb-2",
                        tpl.textMuted,
                      )}
                    >
                      Add a Tip
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[0, 10, 20, 50].map((v) => {
                        const isActive = selectedTip === v && !customTipAmount;
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => {
                              setSelectedTip(v);
                              setCustomTipAmount("");
                            }}
                            className={cn(
                              "py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-all",
                              isActive
                                ? cn(tpl.cartBarClass, "border-transparent shadow-sm")
                                : cn(tpl.sheetSurface, tpl.textMuted),
                            )}
                          >
                            {v === 0 ? "None" : `${v}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Totals */}
                <div
                  className={cn(
                    "rounded-2xl border p-4 space-y-2",
                    tpl.sheetSurface,
                  )}
                >
                  <div
                    className={cn(
                      "flex justify-between text-xs",
                      tpl.textMuted,
                    )}
                  >
                    <span>Subtotal</span>
                    <span className="font-bold tabular-nums">
                      {formatCurrency(cartSubtotal.toString())}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400">
                      <span>Discount</span>
                      <span className="font-bold tabular-nums">
                        -{formatCurrency(discountAmount.toString())}
                      </span>
                    </div>
                  )}
                  {effectiveTip > 0 && (
                    <div
                      className={cn(
                        "flex justify-between text-xs",
                        tpl.textMuted,
                      )}
                    >
                      <span>Tip</span>
                      <span className="font-bold tabular-nums">
                        {formatCurrency(effectiveTip.toString())}
                      </span>
                    </div>
                  )}
                  <div
                    className={cn(
                      "flex items-baseline justify-between pt-2.5 mt-1 border-t",
                      tpl.dividerClass,
                    )}
                  >
                    <span
                      className={cn(
                        "text-xs font-black uppercase tracking-widest",
                        tpl.textPrimary,
                      )}
                    >
                      Total
                    </span>
                    <span
                      className={cn(
                        "text-xl font-black tracking-tight tabular-nums",
                        tpl.priceClass,
                      )}
                    >
                      {formatCurrency(cartTotal.toString())}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sticky Pay Footer */}
              <div
                className={cn(
                  "shrink-0 px-4 sm:px-5 pt-3 pb-6 border-t space-y-2.5 backdrop-blur-md",
                  tpl.stickyBg,
                  tpl.dividerClass,
                )}
              >
                {checkoutShowAccounts ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setCheckoutShowAccounts(false)}
                        className={cn(
                          "inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider",
                          tpl.textMuted,
                        )}
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back
                      </button>
                      <span
                        className={cn(
                          "text-xs font-black tabular-nums",
                          tpl.priceClass,
                        )}
                      >
                        Total: {formatCurrency(cartTotal.toString())}
                      </span>
                    </div>

                    {paymentAccounts.length === 0 ? (
                      <div
                        className={cn(
                          "rounded-xl border p-3.5 text-center text-xs",
                          tpl.sheetSurface,
                          tpl.textMuted,
                        )}
                      >
                        No bank accounts listed. Ask staff for account details.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {paymentAccounts.map((acc) => (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => handleCopyAccount(acc)}
                            className={cn(
                              "w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors active:scale-[0.99]",
                              tpl.sheetSurface,
                            )}
                          >
                            <div className="min-w-0">
                              <p className={cn("text-xs font-black", tpl.textPrimary)}>
                                {acc.provider}
                              </p>
                              <p className={cn("text-[11px] truncate", tpl.textMuted)}>
                                {acc.accountName}
                              </p>
                              <p className={cn("text-xs font-mono font-bold mt-0.5 tabular-nums", tpl.textPrimary)}>
                                {acc.accountNumber}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider shrink-0",
                                tpl.badgeClass,
                              )}
                            >
                              {copiedAccountId === acc.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copy
                                </>
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => placeOrderMutation.mutate("digital")}
                      disabled={placeOrderMutation.isPending}
                      className={cn(
                        "w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all",
                        tpl.cartBarClass,
                      )}
                    >
                      {placeOrderMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>Confirm &amp; Place Order — {formatCurrency(cartTotal.toString())}</>
                      )}
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setCheckoutShowAccounts(true)}
                      disabled={placeOrderMutation.isPending}
                      className={cn(
                        "w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all",
                        tpl.cartBarClass,
                      )}
                    >
                      <Landmark className="w-4 h-4" />
                      Pay with Account — {formatCurrency(cartTotal.toString())}
                    </button>
                    <button
                      type="button"
                      onClick={() => placeOrderMutation.mutate("cash")}
                      disabled={placeOrderMutation.isPending}
                      className={cn(
                        "w-full border py-3 rounded-2xl text-xs font-bold uppercase tracking-widest disabled:opacity-50 active:scale-[0.98] transition-all hover:opacity-80",
                        tpl.sheetSurface,
                        tpl.textPrimary,
                      )}
                    >
                      {placeOrderMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                      ) : (
                        "Pay with Cash"
                      )}
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Service Request Buttons */}
      {!activeOrderId && (
        <ServiceRequestButton
          hotelId={hotelId}
          tableId={tableId}
          hasFloatingCart={cartItemCount > 0}
        />
      )}

      {/* Modifier Sheet */}
      {modifierItem && (
        <ItemModifierSheet
          itemId={modifierItem.id}
          itemName={modifierItem.name}
          basePrice={modifierItem.price}
          onConfirm={handleModifierConfirm}
          onClose={() => setModifierItem(null)}
        />
      )}

      {/* Detail Sheet */}
      {detailItem && (
        <ItemDetailSheet
          item={{
            ...detailItem,
            imageUrl: detailItem.imageUrl || null,
            description: detailItem.description || null,
            descriptionAm: detailItem.descriptionAm || null,
            estimatedPrepTime: detailItem.estimatedPrepTime ?? null,
          }}
          cartQty={cart[detailItem.id]?.qty || 0}
          onAdd={() => handleAddItem(detailItem)}
          onRemove={() => updateCart(detailItem.id, -1)}
          onClose={() => setDetailItem(null)}
        />
      )}

      {accountsModal}

      {/* Table Orders & Bills Modal */}
      {showTableOrdersModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowTableOrdersModal(false)}
        >
          <div
            className={cn(
              "w-full sm:max-w-md rounded-t-[28px] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[82vh] flex flex-col",
              tpl.sheetBg,
              tpl.headerBorder,
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={cn(
                "px-5 py-4 border-b flex items-center justify-between gap-3",
                tpl.dividerClass,
              )}
            >
              <div>
                <h3
                  className={cn(
                    "text-base font-black uppercase tracking-tight",
                    tpl.textPrimary,
                  )}
                >
                  Table Orders
                </h3>
                <p className={cn("text-[11px]", tpl.textMuted)}>
                  Total:{" "}
                  <span className="font-bold tabular-nums">
                    {formatCurrency(
                      tableOrders
                        .reduce((s, o) => s + parseFloat(o.totalAmount || "0"), 0)
                        .toFixed(2),
                    )}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTableOrdersModal(false)}
                aria-label="Close table orders"
                className={cn(
                  "w-8 h-8 rounded-full border flex items-center justify-center",
                  tpl.sheetSurface,
                  tpl.textMuted,
                )}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {tableOrders.map((o, idx) => (
                <div
                  key={o.id}
                  className={cn(
                    "rounded-2xl border p-4 space-y-3",
                    tpl.sheetSurface,
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className={cn("text-xs font-black uppercase tracking-wider", tpl.textPrimary)}>
                        Order #{tableOrders.length - idx}
                      </p>
                      <p className={cn("text-[11px] capitalize", tpl.textMuted)}>
                        {o.status} • {o.paymentStatus === "paid" ? "Paid" : o.orderType === "cash" ? "Cash" : "Account"}
                      </p>
                    </div>
                    <span className={cn("text-sm font-black tabular-nums", tpl.priceClass)}>
                      {formatCurrency(o.totalAmount)}
                    </span>
                  </div>

                  {o.items.length > 0 && (
                    <div className={cn("text-xs space-y-1 pt-2 border-t", tpl.dividerClass, tpl.textMuted)}>
                      {o.items.map((it, i) => (
                        <div key={i} className="flex justify-between gap-2">
                          <span className="truncate">
                            {it.quantity}x {it.name}
                          </span>
                          <span className="tabular-nums shrink-0">
                            {formatCurrency((parseFloat(it.unitPrice) * it.quantity).toFixed(2))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowTableOrdersModal(false);
                        setActiveOrderId(o.id);
                        setOrderStatus(o.status);
                        setCurrentOrderTotal(o.totalAmount);
                        setCurrentOrderPaymentType(o.orderType);
                      }}
                      className={cn(
                        "w-full py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest",
                        tpl.cartBarClass,
                      )}
                    >
                      Track Order
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {tableOrders.length > 0 && (
              <div className={cn("p-4 border-t", tpl.dividerClass)}>
                <button
                  type="button"
                  onClick={() => {
                    setShowTableOrdersModal(false);
                    setViewingReceiptOrderId(tableOrders[0].id);
                  }}
                  className={cn(
                    "w-full py-3 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2",
                    tpl.cartBarClass,
                  )}
                >
                  <Receipt className="w-4 h-4" />
                  View Combined Bill
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
