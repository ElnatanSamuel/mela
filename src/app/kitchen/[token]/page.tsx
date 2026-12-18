"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn, parseUtcDate } from "@/lib/utils";
import {
  ChefHat,
  CheckCircle2,
  Loader2,
  ChevronRight,
  Volume2,
  VolumeX,
  Lock,
  AlertCircle,
  Delete,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ThemeToggle from "@/components/ui/ThemeToggle";

function LiveClock() {
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      setDate(now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="text-center">
      <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground">{time}</p>
      <p className="text-xs font-medium text-muted-foreground mt-1">{date}</p>
    </div>
  );
}

interface Hotel {
  id: string;
  name: string;
  slug: string;
}

interface OrderItem {
  menuItemId: string;
  quantity: number;
  name?: string;
}

interface Order {
  id: string;
  table_id: string;
  tableNumber?: string;
  status: "pending" | "confirmed" | "preparing" | "served" | "completed" | "cancelled";
  total_amount: string;
  created_at: string;
  items?: OrderItem[];
}

function OrderTime({ createdAt, showTimer }: { createdAt: string; showTimer: boolean }) {
  const time = parseUtcDate(createdAt);
  const hh = time.getHours().toString().padStart(2, "0");
  const mm = time.getMinutes().toString().padStart(2, "0");
  const [elapsed, setElapsed] = useState("");
  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, Math.floor((Date.now() - time.getTime()) / 1000));
      const m = Math.floor(diff / 60);
      const s = diff % 60;
      setElapsed(`${m}:${s.toString().padStart(2, "0")}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [createdAt]);
  const mins = parseInt(elapsed.split(":")[0]);
  if (!showTimer) {
    return (
      <span className="tabular-nums font-mono text-xs text-muted-foreground">
        {hh}:{mm}
      </span>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="tabular-nums font-mono text-xs text-muted-foreground">
        {hh}:{mm}
      </span>
      <span className={cn(
        "tabular-nums font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm",
        mins >= 10 ? "bg-red-500/10 text-red-500" : mins >= 5 ? "bg-orange-500/10 text-orange-500" : "bg-muted text-muted-foreground"
      )}>
        {elapsed}
      </span>
    </div>
  );
}

export default function KitchenTokenPage() {
  const { token } = useParams<{ token: string }>();
  const [step, setStep] = useState<"hotel" | "pin" | "display">("hotel");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [hotelData, setHotelData] = useState<{ hotelId: string; hotelName: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const readyTimestamps = useRef<Map<string, number>>(new Map());

  const todayStart = useCallback(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const isToday = useCallback((dateStr: string) => {
    return new Date(dateStr).getTime() >= todayStart().getTime();
  }, [todayStart]);

  const trimColumn = useCallback((items: Order[]) => {
    return items.slice(0, 15);
  }, []);

  const upsertOrder = useCallback((prev: Order[], updated: Partial<Order>) => {
    const idx = prev.findIndex((o) => o.id === updated.id);
    if (idx >= 0) {
      const next = [...prev];
      // Merge — preserve items and tableNumber from existing state
      // since Realtime payloads don't include joined data
      next[idx] = { ...next[idx], ...updated };
      return next;
    }
    return [updated as Order, ...prev];
  }, []);

  const mergeOrders = useCallback((prev: Order[], fetched: Order[]) => {
    let result = [...prev];
    for (const f of fetched) {
      const idx = result.findIndex((o) => o.id === f.id);
      if (idx >= 0) result[idx] = f;
      else result.push(f);
    }
    return result;
  }, []);

  // Auto-dismiss Ready orders using client-side timestamps
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      readyTimestamps.current.forEach((ts, orderId) => {
        if (now - ts >= 300000) {
          readyTimestamps.current.delete(orderId);
        }
      });
      setOrders((prev) =>
        prev.filter((o) => {
          if (o.status !== "served") return true;
          const ts = readyTimestamps.current.get(o.id);
          if (!ts) return false;
          return now - ts < 300000;
        })
      );
    }, 5000);
    return () => clearInterval(id);
  }, []);

  // Track when orders enter Ready (served) status
  const trackReady = useCallback((order: Order) => {
    if (order.status === "served" && !readyTimestamps.current.has(order.id)) {
      readyTimestamps.current.set(order.id, Date.now());
    }
  }, []);

  // On every orders state change, ensure ready orders are tracked
  useEffect(() => {
    orders.forEach(trackReady);
  }, [orders, trackReady]);

  const { data: hotel, isLoading: hotelLoading, error: hotelError } = useQuery<Hotel>({
    queryKey: ["kitchen-hotel", token],
    queryFn: async () => {
      let res = await fetch(`/api/hotels/lookup?token=${token}`);
      if (res.ok) return res.json();
      throw new Error("Hotel not found");
    },
    enabled: !!token,
  });

  const verifyPinMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/verify-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, pin, type: "kitchen" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid PIN");
      return data;
    },
    onSuccess: (data) => {
      setHotelData({ hotelId: data.hotelId, hotelName: data.hotelName });
      setStep("display");
      setPinError("");
    },
    onError: (err: Error) => {
      setPinError(err.message);
      setPin("");
    },
  });

  useEffect(() => {
    if (hotel && step === "hotel") setStep("pin");
  }, [hotel, step]);

  useEffect(() => {
    if (!hotelData) return;
    const fetchOrders = async () => {
      try {
        const res = await fetch(`/api/orders?hotelId=${hotelData.hotelId}&active=true`);
        if (res.ok) {
          const all = await res.json();
          const todayOrders = all.filter((o: Order) => isToday(o.created_at));
          todayOrders.forEach(trackReady);
          setOrders((prev) => mergeOrders(prev, todayOrders));
        }
      } catch {}
    };
    fetchOrders();
    const id = setInterval(fetchOrders, 60000);
    return () => clearInterval(id);
  }, [hotelData, isToday, mergeOrders, trackReady]);

  useEffect(() => {
    if (!hotelData) return;
    const channel = supabase
      .channel(`kitchen-${hotelData.hotelId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `hotel_id=eq.${hotelData.hotelId}` }, (payload) => {
        if (payload.eventType === "INSERT") {
          const newOrder = payload.new as Order;
          if (!isToday(newOrder.created_at)) return;
          trackReady(newOrder);
          setOrders((prev) => trimColumn([newOrder, ...prev]));
          if (soundEnabled) {
            try {
              const ctx = new AudioContext();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.frequency.value = 800;
              gain.gain.value = 0.3;
              osc.start();
              osc.stop(ctx.currentTime + 0.15);
            } catch {}
          }
        } else if (payload.eventType === "UPDATE") {
          const updated = payload.new as Order;
          trackReady(updated);
          setOrders((prev) => upsertOrder(prev, updated));
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [hotelData, soundEnabled, isToday, trimColumn, upsertOrder, trackReady]);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Failed" }));
        throw new Error(err.error || "Failed");
      }
      return res.json();
    },
    onMutate: async ({ id, status }) => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          const updated = { ...o, status: status as Order["status"] };
          trackReady(updated);
          return updated;
        })
      );
    },
    onError: () => {
      if (hotelData) {
        fetch(`/api/orders?hotelId=${hotelData.hotelId}&active=true`)
          .then((r) => r.json())
          .then((all) => {
            const todayOrders = all.filter((o: Order) => isToday(o.created_at));
            todayOrders.forEach(trackReady);
            setOrders((prev) => mergeOrders(prev, todayOrders));
          })
          .catch(() => {});
      }
    },
  });

  const getNextStatus = (s: string) => s === "pending" || s === "confirmed" ? "preparing" : s === "preparing" ? "served" : null;
  const getButtonLabel = (s: string) => s === "pending" || s === "confirmed" ? "Start" : s === "preparing" ? "Ready" : "";
  const getButtonColor = (s: string) =>
    s === "pending" || s === "confirmed"
      ? "bg-amber-500 hover:bg-amber-600 text-white"
      : "bg-primary hover:opacity-90 text-primary-foreground";

  const lastPinTapRef = useRef(0);

  const handleDigit = (digit: string) => {
    const now = Date.now();
    if (now - lastPinTapRef.current < 45) return;
    lastPinTapRef.current = now;
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
    setPinError("");
  };

  const handleBackspace = () => {
    const now = Date.now();
    if (now - lastPinTapRef.current < 45) return;
    lastPinTapRef.current = now;
    setPin((prev) => prev.slice(0, -1));
    setPinError("");
  };

  if (hotelLoading || step === "hotel") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (hotelError || !hotel) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="bg-card border border-border rounded-xl p-6 max-w-sm w-full text-center space-y-3">
          <div className="w-10 h-10 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-foreground">Link Invalid</h2>
          <p className="text-xs text-muted-foreground">This kitchen link is invalid or has been revoked.</p>
        </div>
      </div>
    );
  }

  if (step === "pin") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="bg-card border-b border-border px-4 sm:px-6 py-3 shrink-0">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-muted rounded-lg">
                <ChefHat className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-foreground">{hotel.name}</h1>
                <p className="text-[11px] text-muted-foreground">Kitchen Display</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-sm bg-card border border-border rounded-xl p-6 space-y-5"
          >
            <div className="space-y-3 pb-4 border-b border-border">
              <LiveClock />
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="w-3.5 h-3.5 text-primary" />
                <span>Enter kitchen PIN to unlock</span>
              </div>
            </div>

            <div className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setPinError(""); }}
                onKeyDown={(e) => { if (e.key === "Enter" && pin.length >= 4 && !verifyPinMutation.isPending) verifyPinMutation.mutate(); }}
                placeholder="••••"
                maxLength={6}
                autoFocus
                className="w-full bg-background border border-border rounded-lg py-2.5 px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary tracking-[0.5em] font-mono text-center text-lg"
              />
              {pinError && <p className="text-xs font-medium text-destructive text-center">{pinError}</p>}

              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigit(d)}
                    className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border text-sm font-semibold text-foreground transition-colors active:scale-[0.98] touch-manipulation select-none"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => { setPin(""); setPinError(""); }}
                  className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border text-xs font-semibold text-muted-foreground transition-colors touch-manipulation select-none"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => handleDigit("0")}
                  className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border text-sm font-semibold text-foreground transition-colors active:scale-[0.98] touch-manipulation select-none"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Backspace"
                  className="h-11 rounded-lg bg-muted/60 hover:bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors touch-manipulation select-none"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => verifyPinMutation.mutate()}
              disabled={pin.length < 4 || verifyPinMutation.isPending}
              className="w-full bg-primary text-primary-foreground py-3 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {verifyPinMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Unlock"}
            </button>
          </motion.div>
        </main>
      </div>
    );
  }

  const newOrders = orders.filter((o) => o.status === "pending" || o.status === "confirmed");
  const preparing = orders.filter((o) => o.status === "preparing");
  const ready = orders.filter((o) => o.status === "served");

  const columns = [
    {
      label: "New",
      orders: newOrders.sort((a, b) => parseUtcDate(b.created_at).getTime() - parseUtcDate(a.created_at).getTime()),
      color: "text-orange-500",
      dot: "bg-orange-500",
      bg: "bg-orange-500/5",
      border: "border-orange-500/10",
      showTimer: true,
    },
    {
      label: "Cooking",
      orders: preparing.sort((a, b) => parseUtcDate(a.created_at).getTime() - parseUtcDate(b.created_at).getTime()),
      color: "text-blue-500",
      dot: "bg-blue-500",
      bg: "bg-blue-500/5",
      border: "border-blue-500/10",
      showTimer: true,
    },
    {
      label: "Ready",
      orders: ready.sort((a, b) => parseUtcDate(a.created_at).getTime() - parseUtcDate(b.created_at).getTime()),
      color: "text-green-500",
      dot: "bg-green-500",
      bg: "bg-green-500/5",
      border: "border-green-500/10",
      showTimer: false,
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="bg-card flex items-center justify-between px-4 sm:px-6 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-muted rounded-lg">
            <ChefHat className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-foreground">{hotelData?.hotelName}</h1>
            <p className="text-[11px] font-medium text-primary">Kitchen Display</p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground bg-muted px-2.5 py-0.5 rounded-md ml-1">
            {newOrders.length + preparing.length + ready.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={cn(
              "w-9 h-9 rounded-lg flex items-center justify-center border border-border transition-colors",
              soundEnabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            )}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <ThemeToggle />
        </div>
      </div>

      {/* Columns */}
      <div className="flex-1 flex gap-3 p-3 overflow-x-auto">
        {columns.map((col) => (
          <div key={col.label} className="flex-1 min-w-[280px] flex flex-col">
            {/* Column header */}
            <div className={cn("flex items-center gap-2 px-3 py-2 rounded-lg mb-3", col.bg, "border", col.border)}>
              <div className={cn("w-2 h-2 rounded-full", col.dot)} />
              <span className={cn("text-[10px] font-black uppercase tracking-widest", col.color)}>{col.label}</span>
              <span className="ml-auto text-[10px] font-black text-muted-foreground">{col.orders.length}</span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              <AnimatePresence mode="popLayout">
                {col.orders.map((order) => {
                  const next = getNextStatus(order.status);
                  const isNew = col.label === "New" && Date.now() - parseUtcDate(order.created_at).getTime() < 20000;
                  return (
                    <motion.div
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={cn(
                        "bg-card rounded-xl border border-border",
                        isNew && "border-l-2 border-l-amber-500"
                      )}
                    >
                      <div className="p-2.5">
                        {/* Row 1: Table number + Time */}
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={cn("text-lg font-black text-foreground tracking-tight", isNew && "animate-pulse")}>
                            #{order.tableNumber || "?"}
                          </span>
                          <OrderTime createdAt={order.created_at} showTimer={col.showTimer} />
                        </div>

                        {/* Row 2: Items as a list */}
                        <div className="space-y-0.5 mb-2">
                          {order.items?.map((item, idx) => (
                            <div key={idx} className="flex items-baseline gap-1.5 text-sm">
                              <span className="font-bold text-orange-500 shrink-0 tabular-nums">{item.quantity}x</span>
                              <span className="text-foreground font-medium truncate">{item.name || `Item ${idx + 1}`}</span>
                            </div>
                          ))}
                          {!order.items?.length && (
                            <span className="text-xs text-muted-foreground italic">Loading items...</span>
                          )}
                        </div>

                        {/* Row 3: Action button (New → Start, Cooking → Ready) */}
                        {next && (
                          <button
                            onClick={() => updateStatusMutation.mutate({ id: order.id, status: next })}
                            disabled={updateStatusMutation.isPending && updateStatusMutation.variables?.id === order.id}
                            className={cn(
                              "w-full py-1.5 rounded-md text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1 transition-all active:scale-[0.97] disabled:opacity-50",
                              getButtonColor(order.status)
                            )}
                          >
                            {updateStatusMutation.isPending && updateStatusMutation.variables?.id === order.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <>
                                {getButtonLabel(order.status)} <ChevronRight className="w-3 h-3" />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {col.orders.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center mb-2">
                    <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                    {col.label === "New" ? "All clear" : "Empty"}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
