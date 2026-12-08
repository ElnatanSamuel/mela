"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { formatCurrency, cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { useToastStore } from "@/lib/toast-store";
import { getFastingState } from "@/lib/fasting-calendar";
import { ItemModifierSheet } from "./ItemModifierSheet";
import { ItemDetailSheet } from "./ItemDetailSheet";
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
} from "lucide-react";
import { ServiceRequestButton } from "./ServiceRequestButton";
import { motion, AnimatePresence } from "framer-motion";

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
}

interface Combo {
  id: string;
  name: string;
  totalPrice: string;
  items: ComboItem[];
  savings: number;
}

export default function GuestMenu({
  hotelId,
  hotelSlug,
  tableId,
  hotelName,
}: GuestMenuProps) {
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

  const handleAddCombo = (combo: Combo) => {
    for (const item of combo.items) {
      setCart((prev) => {
        const current = prev[item.menuItemId]?.qty || 0;
        return {
          ...prev,
          [item.menuItemId]: { qty: current + item.quantity, modifiers: [] },
        };
      });
    }
  };

  const [liveItems, setLiveItems] = useState<MenuItem[]>(menuItems);

  useEffect(() => {
    setLiveItems(menuItems);
  }, [menuItems]);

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
          setOrderStatus(payload.new.status);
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
        tipAmount: (selectedTip > 0 ? selectedTip : 0).toFixed(2),
        customerPhone: customerPhone || undefined,
      };

      // Offline: queue order for later sync
      if (!navigator.onLine) {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const request = indexedDB.open("mela-offline", 1);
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
      if (!res.ok) throw new Error("Failed to place order");
      return res.json();
    },
    onSuccess: async (data, paymentMethod) => {
      setCurrentOrderTotal(data.totalAmount);
      setCurrentOrderPaymentType(paymentMethod);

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

      if (paymentMethod === "digital") {
        try {
          const txRef = `mela-${data.id}-${Date.now()}`;
          const chapaRes = await fetch("/api/pay/chapa", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: data.id,
              txRef,
              firstName: "Guest",
              hotelName,
            }),
          });
          const chapaData = await chapaRes.json();
          if (chapaRes.ok && chapaData.checkoutUrl) {
            sessionStorage.setItem(
              "mela-pending-order",
              JSON.stringify({ orderId: data.id, txRef, hotelId, hotelSlug, tableId }),
            );
            window.location.href = chapaData.checkoutUrl;
            return;
          }
          useToastStore.getState().addToast(
            chapaData.error || "Could not start online payment. You can pay from your order status.",
            "error",
          );
        } catch (err) {
          console.error("Chapa init failed:", err);
          useToastStore.getState().addToast(
            "Could not start online payment. You can pay from your order status.",
            "error",
          );
        }
      }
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
    onError: (error) => {
      console.error("Place order failed:", error);
      useToastStore.getState().addToast("Failed to place order. Please try again.", "error");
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
    },
    onError: (error: Error) => {
      useToastStore.getState().addToast(error.message, "error");
      setShowCancelConfirm(false);
    },
  });

  const payNowMutation = useMutation({
    mutationFn: async () => {
      if (!activeOrderId || !currentOrderTotal)
        throw new Error("No order to pay");
      const txRef = `mela-${activeOrderId}-${Date.now()}`;
      const chapaRes = await fetch("/api/pay/chapa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: activeOrderId,
          txRef,
          firstName: "Guest",
          hotelName,
        }),
      });
      const chapaData = await chapaRes.json();
      if (!chapaRes.ok || !chapaData.checkoutUrl) {
        throw new Error(chapaData.error || "Could not start payment");
      }
      sessionStorage.setItem(
        "mela-pending-order",
        JSON.stringify({ orderId: activeOrderId, txRef, hotelId, hotelSlug, tableId }),
      );
      window.location.href = chapaData.checkoutUrl;
    },
    onError: (error: Error) => {
      useToastStore.getState().addToast(error.message || "Payment initialization failed", "error");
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
    const item = liveItems.find((m) => m.id === id);
    const base = parseFloat(item?.price || "0") * entry.qty;
    const modifiers =
      entry.modifiers.reduce((s, m) => s + m.priceDelta, 0) * entry.qty;
    return total + base + modifiers;
  }, 0);

  const discountAmount = appliedPromo?.discount || 0;
  const cartTotal = Math.max(0, cartSubtotal - discountAmount + selectedTip);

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
            className="w-20 h-20 bg-stone-900 rounded-3xl flex items-center justify-center mx-auto mb-6"
          >
            <CheckCircle2 className="w-10 h-10 text-white" />
          </motion.div>

          <h2 className="text-2xl font-black text-stone-900 uppercase tracking-tight mb-2">
            {orderStatus === "served" ? "Order Ready!" : "Order Placed"}
          </h2>
          <p className="text-sm text-stone-400 mb-10">
            {orderStatus === "served"
              ? "Your food is ready to enjoy"
              : "Sit tight, we're working on it"}
          </p>

          <div className="space-y-0 mb-10">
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
                          isCompleted ? "bg-stone-900" : "bg-stone-200",
                        )}
                      />
                    </div>
                  )}
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-500 z-10",
                      isCompleted
                        ? "bg-stone-900"
                        : isActive
                          ? "bg-stone-900 ring-4 ring-stone-100"
                          : "bg-stone-200",
                    )}
                  >
                    {isCompleted && (
                      <CheckCircle2 className="w-4 h-4 text-white" />
                    )}
                    {isActive && !isCompleted && (
                      <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                    )}
                  </div>
                  <div className="pb-8 pt-1">
                    <p
                      className={cn(
                        "text-sm font-bold transition-colors",
                        isCompleted || isActive
                          ? "text-stone-900"
                          : "text-stone-300",
                      )}
                    >
                      {step.label}
                    </p>
                    <p
                      className={cn(
                        "text-xs transition-colors",
                        isCompleted || isActive
                          ? "text-stone-400"
                          : "text-stone-200",
                      )}
                    >
                      {step.sub}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {orderStatus === "served" && currentOrderPaymentType === "cash" && (
            <button
              onClick={() => payNowMutation.mutate()}
              disabled={payNowMutation.isPending}
              className="w-full bg-stone-900 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {payNowMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Pay with Chapa Now"
              )}
            </button>
          )}
          <button
            onClick={() => setActiveOrderId(null)}
            className="w-full bg-stone-900 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform"
          >
            Order Again
          </button>
          {orderStatus === "pending" && (
            <button
              onClick={() => setShowCancelConfirm(true)}
              className="w-full bg-red-50 text-red-600 border border-red-200 py-3 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform mt-2"
            >
              Cancel Order
            </button>
          )}
          <button
            onClick={() => setShowComplaintModal(true)}
            className="w-full text-stone-400 py-3 text-xs font-bold uppercase tracking-widest mt-2"
          >
            Report an Issue
          </button>

          {showComplaintModal && (
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowComplaintModal(false)}
            >
              <div
                className="bg-white rounded-3xl w-full max-w-md p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-lg font-black uppercase tracking-tight text-stone-900 mb-4">
                  What went wrong?
                </h3>
                <textarea
                  value={complaintMessage}
                  onChange={(e) => setComplaintMessage(e.target.value)}
                  placeholder="Tell us about your experience..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-stone-400 resize-none h-28"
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
                    className="flex-1 py-3 border border-stone-200 text-stone-400 text-xs font-bold uppercase tracking-widest rounded-xl"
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
                className="bg-white rounded-3xl w-full max-w-md p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-lg font-black uppercase tracking-tight text-stone-900 mb-2">
                  Cancel Order?
                </h3>
                <p className="text-sm text-stone-400 mb-6">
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
                    className="flex-1 py-3 border border-stone-200 text-stone-400 text-xs font-bold uppercase tracking-widest rounded-xl"
                  >
                    Keep Order
                  </button>
                </div>
              </div>
            </div>
          )}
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
            className="h-32 bg-stone-100 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  // --- Main Menu ---
  return (
    <div className="px-4 pb-32">
      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-300" />
          <input
            type="text"
            placeholder="Search menu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-stone-200 rounded-2xl py-3.5 pl-11 pr-4 text-sm focus:outline-none focus:border-stone-400 transition-colors shadow-sm"
          />
        </div>
      </div>

      {/* Fasting Banner */}
      {fasting.isFastingDay && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <p className="text-xs font-bold text-amber-700">
            የጾም ቀን — {fasting.seasonName}. Vegetarian options shown first.
          </p>
        </div>
      )}

      {/* Combos */}
      {combos.length > 0 && !search && activeCategory === "all" && (
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-lg font-black text-stone-900 uppercase tracking-tight">
              Meal Deals
            </h2>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
            {combos.map((combo) => (
              <div
                key={combo.id}
                className="min-w-[240px] bg-stone-900 text-white rounded-2xl p-5 flex-shrink-0"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-sm font-black uppercase tracking-tight">
                    {combo.name}
                  </h3>
                  {combo.savings > 0 && (
                    <span className="bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full text-[9px] font-black uppercase">
                      Save {formatCurrency(combo.savings.toString())}
                    </span>
                  )}
                </div>
                <div className="space-y-1 mb-4 text-white/60 text-xs">
                  {combo.items.map((item, idx) => (
                    <div key={idx}>
                      {item.quantity}x {item.name}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-black">
                    {formatCurrency(combo.totalPrice)}
                  </span>
                  <button
                    onClick={() => handleAddCombo(combo)}
                    className="bg-white text-stone-900 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-transform"
                  >
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Pills */}
      <div className="mb-8 -mx-4 px-4">
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            onClick={() => setActiveCategory("all")}
            className={cn(
              "px-5 py-2.5 rounded-full text-xs font-bold transition-all shrink-0",
              activeCategory === "all"
                ? "bg-stone-900 text-white shadow-lg"
                : "bg-white text-stone-400 border border-stone-200",
            )}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "px-5 py-2.5 rounded-full text-xs font-bold transition-all shrink-0",
                activeCategory === cat.id
                  ? "bg-stone-900 text-white shadow-lg"
                  : "bg-white text-stone-400 border border-stone-200",
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Dietary Filter Pills */}
      {dietaryTags.length > 0 && (
        <div className="mb-6 -mx-4 px-4">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            <button
              onClick={() => setActiveDietaryFilter(null)}
              className={cn(
                "px-4 py-2 rounded-full text-[10px] font-bold transition-all shrink-0 border",
                activeDietaryFilter === null
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-400 border-stone-200",
              )}
            >
              All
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
                  "px-4 py-2 rounded-full text-[10px] font-bold transition-all shrink-0 border flex items-center gap-1",
                  activeDietaryFilter === tag.id
                    ? "bg-stone-900 text-white border-stone-900"
                    : tag.isAllergen
                      ? "bg-red-50 text-red-600 border-red-200"
                      : "bg-white text-stone-400 border-stone-200",
                )}
              >
                {tag.icon} {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Grouped Menu */}
      <div className="space-y-10">
        {groupedItems.map((group) => (
          <section key={group.id}>
            <h2 className="text-xl font-black text-stone-900 uppercase tracking-tight mb-5">
              {group.name}
            </h2>

            <div className="space-y-3">
              {group.items.map((item, i) => {
                const isUnavailable = !item.isAvailable;
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => !isUnavailable && setDetailItem(item)}
                    className={cn(
                      "bg-white rounded-2xl border border-stone-100 p-4 flex gap-4 transition-all shadow-sm",
                      isUnavailable
                        ? "opacity-40"
                        : "active:scale-[0.98] cursor-pointer",
                    )}
                  >
                    {/* Image */}
                    <div className="w-28 h-28 bg-stone-100 rounded-xl overflow-hidden shrink-0 relative">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Utensils className="w-6 h-6 text-stone-200" />
                        </div>
                      )}
                      {item.isDailySpecial && (
                        <div className="absolute top-2 left-2 bg-amber-500 text-white px-2 py-0.5 rounded-full text-[8px] font-black uppercase">
                          Special
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-stone-900 text-sm leading-tight">
                            {item.name}
                          </h3>
                          <span className="font-black text-stone-900 text-sm whitespace-nowrap">
                            {formatCurrency(item.price)}
                          </span>
                        </div>
                        {item.nameAm && (
                          <p className="text-[11px] text-stone-300 mt-0.5">
                            {item.nameAm}
                          </p>
                        )}
                        {item.description && (
                          <p className="text-xs text-stone-400 mt-1.5 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          {item.isVegetarian && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                              <Leaf className="w-2.5 h-2.5" /> Veg
                            </span>
                          )}
                          {item.isSpicy && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">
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
                                  "inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full",
                                  tag.isAllergen
                                    ? "text-red-600 bg-red-50"
                                    : "text-stone-500 bg-stone-50",
                                )}
                              >
                                {tag.icon} {tag.name}
                              </span>
                            );
                          })}
                          {item.estimatedPrepTime && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-stone-400">
                              <Clock className="w-2.5 h-2.5" />{" "}
                              {item.estimatedPrepTime}m
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Add to cart */}
                      <div className="flex justify-end mt-2">
                        {cart[item.id] ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-2 bg-stone-900 text-white rounded-full p-1"
                          >
                            <button
                              onClick={() => updateCart(item.id, -1)}
                              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center active:bg-white/20"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-black w-5 text-center">
                              {cart[item.id].qty}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddItem(item);
                              }}
                              className="w-8 h-8 rounded-full bg-white flex items-center justify-center active:scale-95 transition-transform"
                            >
                              <Plus className="w-3 h-3 text-stone-900" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddItem(item);
                            }}
                            disabled={isUnavailable}
                            className="bg-stone-900 text-white px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest active:scale-95 transition-transform disabled:opacity-30"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Empty State */}
      {groupedItems.length === 0 && !isLoading && (
        <div className="py-20 text-center">
          <Utensils className="w-12 h-12 text-stone-200 mx-auto mb-4" />
          <p className="text-sm font-bold text-stone-300">No items found</p>
          <p className="text-xs text-stone-200 mt-1">
            Try a different search or category
          </p>
        </div>
      )}

      {/* Floating Cart */}
      <AnimatePresence>
        {cartItemCount > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 inset-x-4 z-[60]"
          >
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className="w-full bg-stone-900 text-white py-4 px-6 rounded-2xl font-black text-xs uppercase tracking-widest shadow-2xl flex items-center justify-between active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center relative">
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-orange-500 rounded-full text-[8px] font-black flex items-center justify-center">
                    {cartItemCount}
                  </span>
                </div>
                <span>View Order</span>
              </div>
              <span className="text-sm tracking-tighter">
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
            onClick={() => setIsCheckoutOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl max-h-[85vh] flex flex-col"
            >
              {/* Handle */}
              <div className="flex justify-center pt-3 pb-2">
                <div className="w-10 h-1 bg-stone-200 rounded-full" />
              </div>

              <div className="px-6 pb-6 flex-1 overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-black text-stone-900 uppercase tracking-tight">
                    Your Order
                  </h3>
                  <button
                    onClick={() => setIsCheckoutOpen(false)}
                    className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center"
                  >
                    <X className="w-4 h-4 text-stone-500" />
                  </button>
                </div>

                {/* Items */}
                <div className="space-y-4 mb-6">
                  {Object.entries(cart).map(([id, entry]) => {
                    const item = liveItems.find((m) => m.id === id);
                    const modifierNames = entry.modifiers
                      .map((m) => m.name)
                      .join(", ");
                    const itemTotal =
                      parseFloat(item?.price || "0") * entry.qty +
                      entry.modifiers.reduce((s, m) => s + m.priceDelta, 0) *
                        entry.qty;
                    return (
                      <div key={id} className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-stone-100 rounded-xl flex items-center justify-center text-xs font-black text-stone-500 shrink-0">
                          {entry.qty}x
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-stone-900 truncate">
                            {item?.name}
                          </p>
                          {modifierNames && (
                            <p className="text-[10px] text-stone-400 truncate">
                              {modifierNames}
                            </p>
                          )}
                        </div>
                        <span className="text-sm font-black text-stone-900">
                          {formatCurrency(itemTotal.toString())}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Phone */}
                <div className="mb-4">
                  <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 block mb-2">
                    Phone (for loyalty)
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+251 9XX XXX XXX"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-stone-400"
                  />
                </div>

                {/* Promo */}
                <div className="mb-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => {
                        setPromoCodeInput(e.target.value.toUpperCase());
                        setAppliedPromo(null);
                        setPromoError("");
                      }}
                      placeholder="Promo Code"
                      className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-wider focus:outline-none focus:border-stone-400"
                    />
                    <button
                      onClick={async () => {
                        if (!promoCodeInput.trim()) return;
                        setIsPromoValidating(true);
                        try {
                          const res = await fetch("/api/promo-codes/validate", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              hotelId,
                              code: promoCodeInput.trim(),
                              orderAmount: cartSubtotal.toString(),
                            }),
                          });
                          const data = await res.json();
                          if (data.valid) setAppliedPromo(data);
                          else setPromoError(data.error || "Invalid code");
                        } catch {
                          setPromoError("Failed");
                        }
                        setIsPromoValidating(false);
                      }}
                      disabled={isPromoValidating || !promoCodeInput.trim()}
                      className="bg-stone-900 text-white px-5 rounded-xl text-xs font-black uppercase tracking-widest disabled:opacity-50"
                    >
                      {isPromoValidating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        "Apply"
                      )}
                    </button>
                  </div>
                  {promoError && (
                    <p className="text-[10px] font-bold text-red-500 mt-1">
                      {promoError}
                    </p>
                  )}
                  {appliedPromo && (
                    <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl px-4 py-2 mt-2">
                      <span className="text-[10px] font-black text-green-700 uppercase">
                        Applied: {appliedPromo.promoCode?.code}
                      </span>
                      <span className="text-xs font-black text-green-700">
                        -{formatCurrency(appliedPromo.discount!.toString())}
                      </span>
                    </div>
                  )}
                </div>

                {/* Tip */}
                <div className="mb-6">
                  <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 block mb-2">
                    Add a Tip
                  </label>
                  <div className="flex gap-2">
                    {[0, 10, 20, 50].map((v) => (
                      <button
                        key={v}
                        onClick={() => {
                          setSelectedTip(v);
                          setCustomTipAmount("");
                        }}
                        className={cn(
                          "flex-1 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all",
                          selectedTip === v && !customTipAmount
                            ? "bg-stone-900 text-white border-stone-900"
                            : "bg-white text-stone-400 border-stone-200",
                        )}
                      >
                        {v === 0 ? "None" : `${v}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Totals */}
                <div className="space-y-2 mb-6">
                  <div className="flex justify-between text-xs text-stone-400">
                    <span>Subtotal</span>
                    <span className="font-bold">
                      {formatCurrency(cartSubtotal.toString())}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-xs text-green-600">
                      <span>Discount</span>
                      <span className="font-bold">
                        -{formatCurrency(discountAmount.toString())}
                      </span>
                    </div>
                  )}
                  {selectedTip > 0 && (
                    <div className="flex justify-between text-xs text-stone-400">
                      <span>Tip</span>
                      <span className="font-bold">
                        {formatCurrency(selectedTip.toString())}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-stone-100">
                    <span className="text-sm font-black text-stone-900 uppercase tracking-widest">
                      Total
                    </span>
                    <span className="text-xl font-black text-stone-900 tracking-tighter">
                      {formatCurrency(cartTotal.toString())}
                    </span>
                  </div>
                </div>

                {/* Pay Buttons */}
                <div className="space-y-3">
                  <button
                    onClick={() => placeOrderMutation.mutate("digital")}
                    disabled={placeOrderMutation.isPending}
                    className="w-full bg-stone-900 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform"
                  >
                    {placeOrderMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        Pay with Chapa — {formatCurrency(cartTotal.toString())}
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => placeOrderMutation.mutate("cash")}
                    disabled={placeOrderMutation.isPending}
                    className="w-full border-2 border-stone-200 text-stone-500 py-4 rounded-2xl text-xs font-black uppercase tracking-widest disabled:opacity-50"
                  >
                    Pay at Counter
                  </button>
                </div>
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
    </div>
  );
}
