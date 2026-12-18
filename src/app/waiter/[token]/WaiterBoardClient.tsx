"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn, parseUtcDate, formatCurrency } from "@/lib/utils";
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
  Lock,
  Coins,
  History,
} from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";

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

export interface StaffOption {
  userId: string;
  name: string;
  role: string;
}

interface WaiterBoardClientProps {
  token: string;
  initialHotel: WaiterHotel;
  staffOptions?: StaffOption[];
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
  { id: "requests", label: "Requests", icon: MessagesSquare },
  { id: "orders", label: "Orders", icon: LayoutList },
  { id: "history", label: "History", icon: History },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function WaiterBoardClient({
  token,
  initialHotel,
  staffOptions = [],
  initialSession,
  initialOrders,
  initialRequests,
}: WaiterBoardClientProps) {
  const addToast = useToastStore((s) => s.addToast);

  const [step, setStep] = useState<"pin" | "board">(
    initialSession ? "board" : "pin"
  );
  const [selectedUserId, setSelectedUserId] = useState(staffOptions[0]?.userId || "");
  const [staffPin, setStaffPin] = useState("");
  const [staffPinError, setStaffPinError] = useState("");
  const [session, setSession] = useState<StaffSession | null>(initialSession);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [requests, setRequests] = useState<ServiceRequest[]>(initialRequests);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("requests");
  const [showManualOrder, setShowManualOrder] = useState(false);
  const [scannerOrder, setScannerOrder] = useState<Order | null>(null);
  const [myTips, setMyTips] = useState<{
    total: number;
    count: number;
    cashTotal: number;
    digitalTotal: number;
  } | null>(null);
  const [mySalesTotal, setMySalesTotal] = useState<number>(0);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const hasInitialDataRef = useRef(Boolean(initialSession));
  const lastPinTapRef = useRef(0);

  const isToday = useCallback((dateStr: string) => {
    const { dayStart } = getAddisDayBounds(getAddisDateString());
    return parseUtcDate(dateStr).getTime() >= dayStart.getTime();
  }, []);

  const verifyStaffPinMutation = useMutation({
    mutationFn: async (pinToVerify: string) => {
      const res = await fetch("/api/staff/verify-staff-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          pin: pinToVerify,
          ...(selectedUserId ? { userId: selectedUserId } : {}),
          includeBoard: true,
        }),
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

  const fetchMyTips = useCallback(async () => {
    if (!session?.hotelId) return;
    try {
      const res = await fetch(`/api/tips/summary?hotelId=${session.hotelId}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.myTips) {
          setMyTips(data.myTips);
        }
        if (typeof data?.mySalesTotal === "number") {
          setMySalesTotal(data.mySalesTotal);
        }
      }
    } catch {}
  }, [session?.hotelId]);

  const fetchOrders = useCallback(async () => {
    if (!session?.hotelId) return;
    try {
      const res = await fetch(
        `/api/orders?hotelId=${session.hotelId}&active=false&scope=waiter`
      );
      if (res.ok) {
        const all = await res.json();
        setOrders(all.filter((o: Order) => isToday(o.created_at)));
      }
    } catch {}
  }, [session?.hotelId, isToday]);

  useEffect(() => {
    if (!session?.hotelId) return;
    fetchMyTips();
    if (!hasInitialDataRef.current) {
      fetchOrders();
    }
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOrders();
        fetchMyTips();
      }
    }, 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchOrders();
        fetchMyTips();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session?.hotelId, fetchOrders, fetchMyTips]);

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

  const completeOrderMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to mark order done");
      }
      return res.json();
    },
    onMutate: async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "completed" } : o))
      );
    },
    onSuccess: () => {
      fetchMyTips();
      addToast("Order done · Table freed", "success");
    },
    onError: (err: Error) => {
      fetchOrders();
      addToast(err.message || "Failed to mark order done", "error");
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

  const historyOrders = useMemo(
    () => orders.filter((o) => o.status === "completed"),
    [orders]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === "pending"),
    [requests]
  );

  // ─── PIN-Only Login ───────────────────────────────────────

  if (step === "pin") {
    const appendDigit = (d: string) => {
      const now = Date.now();
      if (now - lastPinTapRef.current < 45) return;
      lastPinTapRef.current = now;
      setStaffPin((prev) => (prev.length < 6 ? prev + d : prev));
      setStaffPinError("");
    };

    const backspace = () => {
      const now = Date.now();
      if (now - lastPinTapRef.current < 45) return;
      lastPinTapRef.current = now;
      setStaffPin((prev) => prev.slice(0, -1));
      setStaffPinError("");
    };

    return (
      <div className="min-h-dvh bg-background flex flex-col">
        <header className="bg-card border-b border-border px-4 sm:px-6 py-3 shrink-0">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-muted rounded-lg">
                <Utensils className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-foreground">{initialHotel.name}</h1>
                <p className="text-[11px] text-muted-foreground">Waiter Login</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-card border border-border rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-border">
              <div className="p-2 bg-muted rounded-lg">
                <Lock className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Staff Sign In</h2>
                <p className="text-xs text-muted-foreground">Select your name and enter your PIN</p>
              </div>
            </div>

            {staffOptions.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Who are you?
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => {
                    setSelectedUserId(e.target.value);
                    setStaffPinError("");
                  }}
                  className="w-full px-3.5 py-2.5 bg-background border border-border rounded-lg text-sm font-medium text-foreground focus:outline-none focus:border-primary"
                >
                  {staffOptions.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.name} ({s.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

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
                className="w-full bg-background border border-border rounded-lg py-2.5 px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary tracking-[0.5em] font-mono text-center text-lg"
              />
              {staffPinError && (
                <p className="text-xs font-medium text-destructive text-center">
                  {staffPinError}
                </p>
              )}

              {/* Touch Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => appendDigit(digit)}
                    className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border text-sm font-semibold text-foreground transition-colors active:scale-[0.98] touch-manipulation select-none"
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
                  className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border text-xs font-semibold text-muted-foreground transition-colors touch-manipulation select-none"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => appendDigit("0")}
                  className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border text-sm font-semibold text-foreground transition-colors active:scale-[0.98] touch-manipulation select-none"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={backspace}
                  aria-label="Backspace"
                  className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors touch-manipulation select-none"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => verifyStaffPinMutation.mutate(staffPin)}
              disabled={staffPin.length < 4 || (staffOptions.length > 0 && !selectedUserId) || verifyStaffPinMutation.isPending}
              className="w-full bg-primary text-primary-foreground py-3 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {verifyStaffPinMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Sign In"
              )}
            </button>
          </div>
        </main>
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
      <div className="shrink-0 bg-card border-b border-border px-3.5 py-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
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
            <ThemeToggle />
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label="Toggle sound"
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center transition-colors",
                soundEnabled
                  ? "bg-primary/10 text-primary"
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

        {/* Mobile-friendly Today's Total & Tips Strip */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-0.5 px-3 py-2 rounded-lg bg-muted/50 border border-border min-w-0">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
              Today Total
            </span>
            <span className="text-xs font-black font-mono text-foreground tabular-nums truncate">
              {formatCurrency(mySalesTotal)}
            </span>
          </div>
          <div
            className="flex flex-col gap-0.5 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 min-w-0"
            title={
              myTips
                ? `Cash: ${formatCurrency(myTips.cashTotal)} • Account: ${formatCurrency(myTips.digitalTotal)}`
                : "Today's tips"
            }
          >
            <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">
              <Coins className="w-3 h-3 shrink-0" />
              Tips
            </span>
            <span className="text-xs font-black font-mono tabular-nums truncate">
              {formatCurrency(myTips?.total || 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="shrink-0 flex border-b border-border bg-card">
        {tabs.map((tab) => {
          const count =
            tab.id === "orders"
              ? activeOrders.length
              : tab.id === "history"
              ? historyOrders.length
              : pendingRequests.length;
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-2 py-3 text-[11px] font-black uppercase tracking-wider whitespace-nowrap transition-colors relative min-w-0",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {count > 0 && (
                <span className="bg-primary text-primary-foreground text-[9px] font-black px-1.5 py-0.5 rounded-full min-w-[16px] text-center leading-none shrink-0">
                  {count > 99 ? "99+" : count}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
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
                Date.now() - parseUtcDate(order.created_at).getTime() < 30000;
              const isReadyToServe = order.status === "served";
              const isPaid = order.payment_status === "paid";
              const needsCashConfirm =
                isReadyToServe && order.order_type === "cash" && !isPaid;

              return (
                <div
                  key={order.id}
                  className={cn(
                    "bg-card border rounded-xl overflow-hidden transition-all",
                    isReadyToServe
                      ? "border-primary/50 ring-1 ring-primary/20"
                      : "border-border"
                  )}
                >
                  {/* Header: Table + Time on left, Kitchen Status on right */}
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          "text-base font-black text-foreground tracking-tight truncate",
                          isNew && !isReadyToServe && "animate-pulse"
                        )}
                      >
                        #{order.tableNumber || "?"}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                        {parseUtcDate(order.created_at).toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full",
                        order.status === "pending" &&
                          "bg-amber-500/12 text-amber-700 dark:text-amber-400",
                        order.status === "confirmed" &&
                          "bg-blue-500/12 text-blue-700 dark:text-blue-400",
                        order.status === "preparing" &&
                          "bg-blue-500/12 text-blue-700 dark:text-blue-400",
                        isReadyToServe && "bg-primary/15 text-primary"
                      )}
                    >
                      <span
                        className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          order.status === "pending" && "bg-amber-500",
                          (order.status === "confirmed" ||
                            order.status === "preparing") &&
                            "bg-blue-500",
                          isReadyToServe && "bg-primary"
                        )}
                      />
                      {order.status === "pending"
                        ? "Pending"
                        : order.status === "confirmed"
                        ? "Confirmed"
                        : order.status === "preparing"
                        ? "Preparing"
                        : "Ready to Serve"}
                    </span>
                  </div>

                  {/* Items */}
                  {order.items && order.items.length > 0 && (
                    <div className="px-4 py-2.5 border-t border-border/60 space-y-1.5">
                      {order.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2.5 text-sm"
                        >
                          <span className="text-xs font-bold font-mono text-primary tabular-nums w-6 shrink-0">
                            {item.quantity}×
                          </span>
                          <span className="text-foreground font-medium truncate">
                            {item.name || `Item ${idx + 1}`}
                          </span>
                        </div>
                      ))}
                      {order.customer_phone && (
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                          <Phone className="w-3 h-3" />
                          {order.customer_phone}
                        </div>
                      )}
                    </div>
                  )}

                  {/* OCR / Payment Proof Status */}
                  {(order.ocr_status || order.payment_proof_url) && (
                    <div className="px-4 pb-2.5">
                      <button
                        type="button"
                        onClick={() => setScannerOrder(order)}
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-[11px] font-semibold",
                          order.ocr_status === "matched" &&
                            "bg-primary/10 border-primary/30 text-primary",
                          order.ocr_status === "mismatch" &&
                            "bg-destructive/10 border-destructive/30 text-destructive",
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
                            : "Receipt Saved"}
                        </span>
                        <span className="underline text-[10px] uppercase">
                          View
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Footer: Total + Payment status on top row, actions below on mobile */}
                  <div className="px-4 py-3 bg-muted/30 border-t border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex items-center justify-between sm:justify-start gap-2">
                      <span className="text-sm font-black font-mono text-foreground tabular-nums whitespace-nowrap">
                        {parseFloat(order.total_amount || "0").toFixed(2)} ETB
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap",
                          isPaid
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {isPaid ? "Paid" : "Unpaid"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      {!isPaid && (
                        <>
                          {needsCashConfirm &&
                            canConfirmOrderPayment(session?.role) && (
                              <button
                                type="button"
                                onClick={() =>
                                  confirmCashMutation.mutate(order.id)
                                }
                                disabled={confirmCashMutation.isPending}
                                className="flex-1 sm:flex-initial justify-center px-3 py-2 rounded-lg bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 disabled:opacity-50 active:scale-[0.98] transition-all hover:opacity-90 whitespace-nowrap"
                              >
                                {confirmCashMutation.isPending ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <>
                                    <DollarSign className="w-3 h-3" />
                                    Cash
                                  </>
                                )}
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => setScannerOrder(order)}
                            className="flex-1 sm:flex-initial justify-center px-3 py-2 rounded-lg bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 active:scale-[0.98] transition-all hover:opacity-90 whitespace-nowrap"
                          >
                            <Camera className="w-3 h-3" />
                            Scan Pay
                          </button>
                        </>
                      )}
                      {(isPaid || isReadyToServe) && (
                        <button
                          type="button"
                          onClick={() => completeOrderMutation.mutate(order.id)}
                          disabled={completeOrderMutation.isPending}
                          className="flex-1 sm:flex-initial justify-center px-3 py-2 rounded-lg bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 disabled:opacity-50 active:scale-[0.98] transition-all hover:bg-emerald-700 whitespace-nowrap"
                        >
                          {completeOrderMutation.isPending ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              Done
                            </>
                          )}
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
                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5 text-primary" />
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
                      className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition-all hover:opacity-90"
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

        {activeTab === "history" && (
          <div className="p-3 space-y-2.5 max-w-lg mx-auto">
            {historyOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4">
                  <History className="w-8 h-8 text-muted-foreground/40" />
                </div>
                <h2 className="text-lg font-black text-foreground tracking-tight mb-1">
                  No Completed Orders Today
                </h2>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">
                  Orders marked done today will appear here
                </p>
              </div>
            ) : (
              historyOrders.map((order) => {
                const isPaid = order.payment_status === "paid";
                return (
                  <div
                    key={order.id}
                    className="bg-card border border-border rounded-xl overflow-hidden"
                  >
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base font-black text-foreground tracking-tight truncate">
                          #{order.tableNumber || "?"}
                        </span>
                        <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                          {parseUtcDate(order.created_at).toLocaleTimeString(
                            "en-GB",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Done
                      </span>
                    </div>

                    {order.items && order.items.length > 0 && (
                      <div className="px-4 py-2.5 border-t border-border/60 space-y-1">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 text-xs"
                          >
                            <span className="font-bold font-mono text-primary tabular-nums w-6 shrink-0">
                              {item.quantity}×
                            </span>
                            <span className="text-foreground font-medium truncate">
                              {item.name || `Item ${idx + 1}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="px-4 py-2 bg-muted/30 border-t border-border/60 flex items-center justify-between gap-2 text-xs">
                      <span className="font-black font-mono text-foreground tabular-nums">
                        {parseFloat(order.total_amount || "0").toFixed(2)} ETB
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-wider",
                          isPaid ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                        )}
                      >
                        {isPaid ? "Paid" : "Unpaid"} ·{" "}
                        {order.order_type === "cash" ? "Cash" : "Account"}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Floating Add Manual Order Button */}
      <button
        type="button"
        onClick={() => setShowManualOrder(true)}
        className="fixed bottom-5 right-4 z-40 bg-primary text-primary-foreground px-4 py-3.5 rounded-2xl shadow-lg flex items-center gap-2 text-xs font-black uppercase tracking-widest active:scale-95 transition-all hover:opacity-90"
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
