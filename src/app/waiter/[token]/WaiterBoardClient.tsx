"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { canConfirmOrderPayment } from "@/lib/order-rules";
import { useToastStore } from "@/lib/toast-store";
import { getAddisDateString, getAddisDayBounds } from "@/lib/order-rules";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Loader2,
  ChevronRight,
  AlertCircle,
  Clock,
  Phone,
  Utensils,
  LayoutList,
  MessagesSquare,
  DollarSign,
  Hand,
  LogOut,
  Plus,
  Camera,
  AlertTriangle,
  Receipt,
  Delete,
} from "lucide-react";

const ManualOrderSheet = dynamic(
  () => import("@/components/waiter/ManualOrderSheet").then((m) => m.ManualOrderSheet),
  { ssr: false }
);

const ReceiptScannerModal = dynamic(
  () => import("@/components/waiter/ReceiptScannerModal").then((m) => m.ReceiptScannerModal),
  { ssr: false }
);

export interface WaiterHotel {
  id: string;
  name: string;
  slug: string;
}

export interface OrderItem {
  menuItemId?: string;
  quantity: number;
  name?: string | null;
}

export interface Order {
  id: string;
  table_id: string;
  tableNumber?: string;
  status: "pending" | "confirmed" | "preparing" | "served" | "completed" | "cancelled";
  order_type?: string;
  payment_status?: string;
  total_amount: string;
  created_at: string;
  items?: OrderItem[];
  customer_phone?: string | null;
  payment_proof_url?: string | null;
  ocr_amount?: string | null;
  ocr_status?: "matched" | "mismatch" | "unreadable" | null;
}

export interface ServiceRequest {
  id: string;
  tableId: string;
  tableNumber?: string;
  type: "call_waiter" | "request_bill" | "need_help";
  status: "pending" | "acknowledged" | "resolved";
  createdAt: string;
  tables?: { tableNumber: string };
}

export interface StaffSession {
  userId: string;
  name: string;
  role: string;
  hotelId: string;
  hotelName: string;
  assignmentEnabled: boolean;
  assignedTableIds: string[];
}

interface WaiterBoardClientProps {
  token: string;
  initialHotel: WaiterHotel;
  initialSession: StaffSession | null;
  initialOrders: Order[];
  initialRequests: ServiceRequest[];
}

let sharedAudioCtx: AudioContext | null = null;

function playBeep(freq: number = 600, duration: number = 0.1) {
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioContext();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.frequency.value = freq;
    gain.gain.value = 0.2;
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + duration);
  } catch {}
}

const tabs = [
  { id: "orders", label: "Orders", icon: LayoutList },
  { id: "requests", label: "Requests", icon: MessagesSquare },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function WaiterBoardClient({
  token,
  initialHotel,
  initialSession,
  initialOrders,
  initialRequests,
}: WaiterBoardClientProps) {
  const addToast = useToastStore((s) => s.addToast);

  const [step, setStep] = useState<"pin" | "board">(
    initialSession ? "board" : "pin"
  );
  const [staffPin, setStaffPin] = useState("");
  const [staffPinError, setStaffPinError] = useState("");
  const [session, setSession] = useState<StaffSession | null>(initialSession);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [requests, setRequests] = useState<ServiceRequest[]>(initialRequests);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("orders");
  const [showManualOrder, setShowManualOrder] = useState(false);
  const [scannerOrder, setScannerOrder] = useState<Order | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const hasInitialDataRef = useRef(Boolean(initialSession));

  const isToday = useCallback((dateStr: string) => {
    const { dayStart } = getAddisDayBounds(getAddisDateString());
    return new Date(dateStr).getTime() >= dayStart.getTime();
  }, []);

  const verifyStaffPinMutation = useMutation({
    mutationFn: async (pinToVerify: string) => {
      const res = await fetch("/api/staff/verify-staff-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, pin: pinToVerify, includeBoard: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid PIN");
      return data as StaffSession & {
        orders?: Order[];
        requests?: ServiceRequest[];
      };
    },
    onSuccess: (data) => {
      const { orders: nextOrders, requests: nextRequests, ...sessionData } = data;
      if (nextOrders) {
        setOrders(nextOrders.filter((o) => isToday(o.created_at)));
      }
      if (nextRequests) {
        setRequests(nextRequests.filter((r) => r.status === "pending"));
      }
      hasInitialDataRef.current = Boolean(nextOrders && nextRequests);
      setSession(sessionData);
      setStep("board");
      setStaffPinError("");
      setStaffPin("");
    },
    onError: (err: Error) => {
      setStaffPinError(err.message);
      setStaffPin("");
    },
  });

  const handleLogout = async () => {
    await fetch("/api/staff/verify-staff-pin", { method: "DELETE" }).catch(() => {});
    hasInitialDataRef.current = false;
    setSession(null);
    setOrders([]);
    setRequests([]);
    setStaffPin("");
    setStep("pin");
  };

  // ─── Orders ────────────────────────────────────────────────

  const fetchOrders = useCallback(async () => {
    if (!session?.hotelId) return;
    try {
      const res = await fetch(
        `/api/orders?hotelId=${session.hotelId}&active=true&scope=waiter`
      );
      if (res.ok) {
        const all = await res.json();
        setOrders(all.filter((o: Order) => isToday(o.created_at)));
      }
    } catch {}
  }, [session?.hotelId, isToday]);

  useEffect(() => {
    if (!session?.hotelId) return;
    if (!hasInitialDataRef.current) {
      fetchOrders();
    }
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOrders();
      }
    }, 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchOrders();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session?.hotelId, fetchOrders]);

  useEffect(() => {
    if (!session?.hotelId) return;
    const channel = supabase
      .channel(`waiter-orders-${session.hotelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `hotel_id=eq.${session.hotelId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" && soundEnabledRef.current) {
            playBeep(800, 0.15);
          }
          fetchOrders();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.hotelId, fetchOrders]);

  // ─── Service Requests ──────────────────────────────────────

  const fetchRequests = useCallback(async () => {
    if (!session?.hotelId) return;
    try {
      const res = await fetch(
        `/api/service-requests?hotelId=${session.hotelId}&scope=waiter`
      );
      if (res.ok) {
        const data = await res.json();
        setRequests(data.filter((r: ServiceRequest) => r.status === "pending"));
      }
    } catch {}
  }, [session?.hotelId]);

  useEffect(() => {
    if (!session?.hotelId) return;
    if (!hasInitialDataRef.current) {
      fetchRequests();
    }
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchRequests();
      }
    }, 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchRequests();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session?.hotelId, fetchRequests]);

  useEffect(() => {
    if (!session?.hotelId) return;
    const channel = supabase
      .channel(`waiter-requests-${session.hotelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_requests",
          filter: `hotel_id=eq.${session.hotelId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            if (soundEnabledRef.current) {
              playBeep(500, 0.15);
              setTimeout(() => playBeep(700, 0.12), 200);
            }
            addToast("New service request", "info");
          }
          fetchRequests();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.hotelId, addToast, fetchRequests]);

  // ─── Mutations ────────────────────────────────────────────

  const serveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "served" }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onMutate: async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "served" } : o))
      );
    },
    onError: () => {
      fetchOrders();
      addToast("Could not update order status", "error");
    },
  });

  const prepareMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "preparing" }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onMutate: async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "preparing" } : o))
      );
    },
    onError: () => {
      fetchOrders();
      addToast("Could not start order", "error");
    },
  });

  const confirmCashMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "paid" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to confirm payment");
      }
      return res.json();
    },
    onMutate: async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, payment_status: "paid" } : o))
      );
    },
    onSuccess: () => {
      addToast("Payment confirmed", "success");
    },
    onError: (err: Error) => {
      fetchOrders();
      addToast(err.message || "Failed to confirm payment", "error");
    },
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/service-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "acknowledged" }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onMutate: async (id) => {
      setRequests((prev) => prev.filter((r) => r.id !== id));
    },
    onError: () => {
      fetchRequests();
      addToast("Could not acknowledge request", "error");
    },
  });

  // ─── Derived ──────────────────────────────────────────────

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== "completed" && o.status !== "cancelled"
      ),
    [orders]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === "pending"),
    [requests]
  );

  // ─── PIN-Only Login ───────────────────────────────────────

  if (step === "pin") {
    const appendDigit = (d: string) => {
      if (staffPin.length >= 6) return;
      setStaffPin((prev) => prev + d);
      setStaffPinError("");
    };

    const backspace = () => {
      setStaffPin((prev) => prev.slice(0, -1));
      setStaffPinError("");
    };

    return (
      <div className="min-h-dvh bg-background flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-xs space-y-6">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 bg-orange-500 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Utensils className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-black text-foreground uppercase tracking-tight">
              {initialHotel.name}
            </h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">
              Waiter PIN Login
            </p>
          </div>

          <div className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={staffPin}
              onChange={(e) => {
                setStaffPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                setStaffPinError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && staffPin.length >= 4) {
                  verifyStaffPinMutation.mutate(staffPin);
                }
              }}
              placeholder="••••"
              maxLength={6}
              aria-label="Staff PIN"
              className="w-full bg-card border border-border rounded-xl py-3.5 px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-orange-500 tracking-[0.6em] font-mono text-center text-2xl"
            />
            {staffPinError && (
              <p className="text-xs font-bold text-red-500 text-center">
                {staffPinError}
              </p>
            )}
          </div>

          {/* Mobile Touch Keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="h-14 rounded-xl bg-card border border-border text-xl font-black text-foreground active:scale-95 active:bg-muted transition-transform"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setStaffPin("");
                setStaffPinError("");
              }}
              className="h-14 rounded-xl bg-card border border-border text-xs font-black uppercase tracking-wider text-muted-foreground active:scale-95"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => appendDigit("0")}
              className="h-14 rounded-xl bg-card border border-border text-xl font-black text-foreground active:scale-95 active:bg-muted transition-transform"
            >
              0
            </button>
            <button
              type="button"
              onClick={backspace}
              aria-label="Backspace"
              className="h-14 rounded-xl bg-card border border-border flex items-center justify-center text-muted-foreground active:scale-95"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => verifyStaffPinMutation.mutate(staffPin)}
            disabled={staffPin.length < 4 || verifyStaffPinMutation.isPending}
            className="w-full bg-orange-500 text-white py-4 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform"
          >
            {verifyStaffPinMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              "Sign In"
            )}
          </button>
        </div>
      </div>
    );
  }

  // ─── Main Board ───────────────────────────────────────────

  const requestTypeLabel = (t: string) =>
    t === "call_waiter"
      ? "Call Waiter"
      : t === "request_bill"
      ? "Request Bill"
      : "Need Help";

  const requestTypeIcon = (t: string) =>
    t === "call_waiter" ? Hand : t === "request_bill" ? Receipt : AlertCircle;

  const isScopedToAssigned =
    session?.assignmentEnabled && session?.role === "waiter";

  return (
    <div className="h-dvh bg-background flex flex-col overflow-hidden relative">
      {/* Top bar */}
      <div className="shrink-0 bg-card border-b border-border px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-orange-500 rounded-xl flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black uppercase tracking-tight text-foreground truncate">
                  {session?.hotelName}
                </h1>
                <span className="shrink-0 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                  {isScopedToAssigned ? "My Tables" : "All Orders"}
                </span>
              </div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest truncate">
                {session?.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label="Toggle sound"
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center transition-colors",
                soundEnabled
                  ? "bg-orange-500/10 text-orange-500"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {soundEnabled ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={handleLogout}
              aria-label="Sign out"
              className="w-9 h-9 rounded-xl bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="shrink-0 flex border-b border-border bg-card">
        {tabs.map((tab) => {
          const count =
            tab.id === "orders" ? activeOrders.length : pendingRequests.length;
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 text-xs font-black uppercase tracking-widest transition-colors relative",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              {count > 0 && (
                <span className="bg-orange-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center leading-none">
                  {count > 99 ? "99+" : count}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-24">
        {activeTab === "orders" && (
          <div className="p-3 space-y-2.5 max-w-lg mx-auto">
            {activeOrders.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 bg-green-500/10 rounded-2xl flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <h2 className="text-lg font-black text-foreground tracking-tight mb-1">
                  All Clear
                </h2>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">
                  {isScopedToAssigned && (session?.assignedTableIds?.length ?? 0) === 0
                    ? "No tables assigned to you"
                    : "No active orders"}
                </p>
              </div>
            )}

            {activeOrders.map((order) => {
              const isNew =
                Date.now() - new Date(order.created_at).getTime() < 30000;
              const isServed = order.status === "served";
              const isPaid = order.payment_status === "paid";
              const needsCashConfirm =
                isServed && order.order_type === "cash" && !isPaid;

              return (
                <div
                  key={order.id}
                  className={cn(
                    "bg-card border border-border rounded-xl overflow-hidden transition-colors",
                    isNew && !isServed && "border-l-4 border-l-orange-500"
                  )}
                >
                  <div className="p-3.5 space-y-2.5">
                    {/* Row 1: Table + Status + Total + Time */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={cn(
                            "text-2xl font-black text-foreground tracking-tight",
                            isNew && !isServed && "animate-pulse"
                          )}
                        >
                          #{order.tableNumber || "?"}
                        </span>
                        <span
                          className={cn(
                            "text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded",
                            order.status === "pending" &&
                              "bg-yellow-500/15 text-yellow-600",
                            order.status === "confirmed" &&
                              "bg-blue-500/15 text-blue-600",
                            order.status === "preparing" &&
                              "bg-blue-500/15 text-blue-600",
                            isServed && "bg-green-500/15 text-green-600"
                          )}
                        >
                          {order.status === "pending"
                            ? "New"
                            : order.status === "confirmed"
                            ? "Confirmed"
                            : order.status === "preparing"
                            ? "Preparing"
                            : "Served"}
                        </span>
                        <span
                          className={cn(
                            "text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded",
                            isPaid
                              ? "bg-green-500/15 text-green-600"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {isPaid ? "Paid" : "Unpaid"}
                        </span>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-black font-mono text-foreground">
                          {parseFloat(order.total_amount || "0").toFixed(2)} ETB
                        </p>
                        <div className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground font-bold">
                          <Clock className="w-3 h-3" />
                          <span>
                            {new Date(order.created_at).toLocaleTimeString(
                              "en-GB",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Items */}
                    {order.items && order.items.length > 0 && (
                      <div className="space-y-0.5">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-baseline gap-1.5 text-sm"
                          >
                            <span className="font-black text-orange-500 shrink-0 tabular-nums">
                              {item.quantity}x
                            </span>
                            <span className="text-foreground font-medium truncate">
                              {item.name || `Item ${idx + 1}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {order.customer_phone && (
                      <div className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                        <Phone className="w-3 h-3" />
                        {order.customer_phone}
                      </div>
                    )}

                    {/* OCR / Payment Proof Status */}
                    {(order.ocr_status || order.payment_proof_url) && (
                      <button
                        type="button"
                        onClick={() => setScannerOrder(order)}
                        className={cn(
                          "w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-[11px] font-bold",
                          order.ocr_status === "matched" &&
                            "bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-400",
                          order.ocr_status === "mismatch" &&
                            "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400",
                          (!order.ocr_status ||
                            order.ocr_status === "unreadable") &&
                            "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400"
                        )}
                      >
                        <span className="flex items-center gap-1.5">
                          {order.ocr_status === "matched" ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {order.ocr_status === "matched"
                            ? `Receipt Matched (${order.ocr_amount} ETB)`
                            : order.ocr_status === "mismatch"
                            ? `Mismatch: ${order.ocr_amount} vs ${parseFloat(order.total_amount).toFixed(2)} ETB`
                            : "Receipt Saved (Tap to check)"}
                        </span>
                        <span className="underline text-[10px] uppercase">
                          View
                        </span>
                      </button>
                    )}

                    {/* Row 3: Actions */}
                    <div className="flex gap-2 pt-0.5">
                      {order.status === "preparing" && (
                        <button
                          onClick={() => serveMutation.mutate(order.id)}
                          disabled={serveMutation.isPending}
                          className="flex-1 bg-green-500 text-white py-3 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition-transform"
                        >
                          {serveMutation.isPending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              Serve <CheckCircle2 className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                      {(order.status === "pending" ||
                        order.status === "confirmed") && (
                        <button
                          onClick={() => prepareMutation.mutate(order.id)}
                          disabled={prepareMutation.isPending}
                          className="flex-1 bg-orange-500 text-white py-3 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition-transform"
                        >
                          {prepareMutation.isPending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              Start <ChevronRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                      {needsCashConfirm && canConfirmOrderPayment(session?.role) && (
                        <button
                          onClick={() => confirmCashMutation.mutate(order.id)}
                          disabled={confirmCashMutation.isPending}
                          className="flex-1 bg-green-600 text-white py-3 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition-transform"
                        >
                          {confirmCashMutation.isPending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              Confirm Cash <DollarSign className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                      {!isPaid && (
                        <button
                          type="button"
                          onClick={() => setScannerOrder(order)}
                          className="px-3.5 py-3 rounded-lg bg-card border border-border text-foreground text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                        >
                          <Camera className="w-3.5 h-3.5 text-orange-500" />
                          Scan Pay
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "requests" && (
          <div className="p-3 space-y-2.5 max-w-lg mx-auto">
            {pendingRequests.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 bg-green-500/10 rounded-2xl flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <h2 className="text-lg font-black text-foreground tracking-tight mb-1">
                  No Requests
                </h2>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">
                  All guests are taken care of
                </p>
              </div>
            )}

            {pendingRequests.map((req) => {
              const Icon = requestTypeIcon(req.type);
              const tableNum =
                req.tableNumber || req.tables?.tableNumber || "?";
              return (
                <div
                  key={req.id}
                  className="bg-card border border-border rounded-xl overflow-hidden"
                >
                  <div className="p-3.5">
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 bg-orange-500/10 rounded-lg flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5 text-orange-500" />
                        </div>
                        <div>
                          <p className="text-sm font-black text-foreground">
                            Table #{tableNum}
                          </p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            {requestTypeLabel(req.type)}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-bold">
                        {new Date(req.createdAt).toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <button
                      onClick={() => acknowledgeMutation.mutate(req.id)}
                      disabled={acknowledgeMutation.isPending}
                      className="w-full bg-orange-500 text-white py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition-transform"
                    >
                      {acknowledgeMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        "Acknowledge"
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Add Manual Order Button */}
      <button
        type="button"
        onClick={() => setShowManualOrder(true)}
        className="fixed bottom-5 right-4 z-40 bg-orange-500 text-white px-4 py-3.5 rounded-2xl shadow-lg flex items-center gap-2 text-xs font-black uppercase tracking-widest active:scale-95 transition-transform"
      >
        <Plus className="w-4 h-4" />
        New Order
      </button>

      {/* Manual Order Sheet */}
      {showManualOrder && session && (
        <ManualOrderSheet
          hotelId={session.hotelId}
          role={session.role}
          assignmentEnabled={session.assignmentEnabled}
          assignedTableIds={session.assignedTableIds}
          onClose={() => setShowManualOrder(false)}
          onOrderCreated={() => {
            fetchOrders();
            setActiveTab("orders");
          }}
        />
      )}

      {/* Receipt Scanner Modal */}
      {scannerOrder && (
        <ReceiptScannerModal
          order={scannerOrder}
          onClose={() => setScannerOrder(null)}
          onSaved={(result) => {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === scannerOrder.id ? { ...o, ...result } : o
              )
            );
          }}
        />
      )}
    </div>
  );
}
