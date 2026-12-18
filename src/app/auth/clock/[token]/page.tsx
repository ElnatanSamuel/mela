"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LogIn,
  LogOut,
  Loader2,
  User,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Lock,
  Clock,
  Search,
  X,
  Delete,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ThemeToggle from "@/components/ui/ThemeToggle";

interface StaffMember {
  id?: string;
  userId?: string;
  name: string | null;
  role: string;
  isClockedIn?: boolean;
  clockInTime?: string | null;
  hasPin?: boolean;
}

interface Hotel {
  id: string;
  name: string;
  slug: string;
}

interface Schedule {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

function LiveClock({ compact = false }: { compact?: boolean }) {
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

  if (compact) {
    return (
      <div className="text-right">
        <p className="text-lg sm:text-xl font-bold tabular-nums tracking-tight text-foreground leading-none">{time}</p>
        <p className="text-[11px] font-medium text-muted-foreground mt-1">{date}</p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground">{time}</p>
      <p className="text-xs font-medium text-muted-foreground mt-1">{date}</p>
    </div>
  );
}

const ROLE_COLORS: Record<string, string> = {
  waiter: "bg-blue-500/10 text-blue-500",
  biller: "bg-sky-500/10 text-sky-500",
  chef: "bg-amber-500/10 text-amber-500",
  kitchen: "bg-amber-500/10 text-amber-500",
  busboy: "bg-primary/10 text-primary",
  cleaner: "bg-teal-500/10 text-teal-500",
  manager: "bg-muted text-muted-foreground",
  owner: "bg-destructive/10 text-destructive",
};

const ROLE_LABELS: Record<string, string> = {
  waiter: "Waiter",
  biller: "Biller",
  chef: "Chef",
  kitchen: "Kitchen",
  busboy: "Busboy",
  cleaner: "Cleaner",
  manager: "Manager",
  owner: "Owner",
};

export default function ClockTokenPage() {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"hotel" | "pin" | "list" | "detail">("hotel");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "in" | "out">("all");
  const [search, setSearch] = useState("");
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const { data: hotel, isLoading: hotelLoading, error: hotelError } = useQuery<Hotel>({
    queryKey: ["clock-hotel", token],
    queryFn: async () => {
      let res = await fetch(`/api/hotels/lookup?token=${token}`);
      if (res.ok) return res.json();
      res = await fetch(`/api/hotels/lookup?slug=${token}`);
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
        body: JSON.stringify({ token, pin, type: "clock" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid PIN");
      return data;
    },
    onSuccess: () => { setStep("list"); setPinError(""); },
    onError: (err: Error) => { setPinError(err.message); setPin(""); },
  });

  const { data: staff = [], isLoading: staffLoading } = useQuery<StaffMember[]>({
    queryKey: ["staff-list", hotel?.id],
    queryFn: async () => {
      const r = await fetch(`/api/staff/clock-by-name?hotelId=${hotel?.id}`);
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!hotel?.id && step !== "pin" && step !== "hotel",
  });

  const { data: schedules = [] } = useQuery<Schedule[]>({
    queryKey: ["schedules", hotel?.id],
    queryFn: async () => {
      const r = await fetch("/api/staff/schedules");
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!hotel?.id && step !== "pin" && step !== "hotel",
  });

  const todaySchedule = useMemo(() => {
    const today = new Date().getDay();
    return schedules.find((s) => s.dayOfWeek === today);
  }, [schedules]);

  const clockMutation = useMutation({
    mutationFn: async ({ action, id, staffPinCode }: { action: "in" | "out"; id: string; staffPinCode?: string }) => {
      const res = await fetch("/api/staff/clock-by-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, identifier: id, hotelId: hotel?.id, pin: staffPinCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return { ...data, action };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["staff-list", hotel?.id] });
      setResult({ success: true, message: `${selectedStaff?.name || "Staff"} clocked ${data.action === "in" ? "in" : "out"}` });
      setStaffPin("");
      setSelectedStaff(null);
      setStep("list");
      setTimeout(() => setResult(null), 3500);
    },
    onError: (err: Error) => {
      setResult({ success: false, message: err.message });
      setTimeout(() => setResult(null), 3000);
    },
  });

  useEffect(() => { if (hotel && step === "hotel") setStep("pin"); }, [hotel, step]);

  const clockableStaff = useMemo(
    () => staff.filter((s) => !["owner", "manager", "platform_admin"].includes(s.role)),
    [staff]
  );

  const clockedInCount = useMemo(() => clockableStaff.filter((s) => s.isClockedIn).length, [clockableStaff]);
  const clockedOutCount = clockableStaff.length - clockedInCount;

  const filtered = useMemo(() => {
    let list = clockableStaff;
    if (statusFilter === "in") list = list.filter((s) => s.isClockedIn);
    if (statusFilter === "out") list = list.filter((s) => !s.isClockedIn);
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter((s) =>
      (s.name && s.name.toLowerCase().includes(q)) ||
      s.role.toLowerCase().includes(q) ||
      (s.userId && s.userId.toLowerCase().includes(q))
    );
  }, [clockableStaff, statusFilter, search]);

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

  // Loading
  if (hotelLoading || step === "hotel") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Not found
  if (hotelError || !hotel) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="bg-card border border-border rounded-xl p-6 max-w-sm w-full text-center space-y-3">
          <div className="w-10 h-10 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-foreground">Link Invalid</h2>
          <p className="text-xs text-muted-foreground">This clock link is invalid or has been revoked.</p>
        </div>
      </div>
    );
  }

  // PIN Entry
  if (step === "pin") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="bg-card border-b border-border px-4 sm:px-6 py-3 shrink-0">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-muted rounded-lg">
                <Clock className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-foreground">{hotel.name}</h1>
                <p className="text-[11px] text-muted-foreground">Staff Clock Terminal</p>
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
                <span>Enter PIN to unlock</span>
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

  // Staff List with Search
  if (step === "list") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="bg-card border-b border-border px-4 sm:px-6 py-3.5 shrink-0">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-muted rounded-lg">
                <Clock className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-foreground">{hotel.name}</h1>
                <p className="text-[11px] font-medium text-primary">Staff Clock</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {todaySchedule && (
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-lg border border-border text-xs font-medium text-foreground">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  <span>Today: {todaySchedule.startTime} — {todaySchedule.endTime}</span>
                </div>
              )}
              <LiveClock compact />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or role..."
                  className="w-full bg-card border border-border rounded-lg py-2.5 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    statusFilter === "all"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  All ({clockableStaff.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("in")}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    statusFilter === "in"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  In ({clockedInCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("out")}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    statusFilter === "out"
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  Out ({clockedOutCount})
                </button>
              </div>
            </div>

            {staffLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="bg-card border border-border rounded-xl text-center py-12 px-4">
                <User className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-xs font-medium text-muted-foreground">
                  {search ? "No matching staff found" : "No staff members here"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filtered.map((member, i) => (
                  <button
                    key={member.id || member.userId || `${member.name}-${i}`}
                    type="button"
                    onClick={() => { setSelectedStaff(member); setStaffPin(""); setResult(null); setStep("detail"); }}
                    className="w-full bg-card border border-border rounded-xl p-3.5 flex items-center gap-3 hover:border-primary/60 transition-colors text-left"
                  >
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <span className="text-sm font-bold text-foreground">
                        {(member.name || "?")[0]?.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{member.name || "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">{ROLE_LABELS[member.role] || member.role}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                        member.isClockedIn
                          ? "bg-primary/10 text-primary border-primary/20"
                          : "bg-muted text-muted-foreground border-border"
                      }`}
                    >
                      {member.isClockedIn
                        ? `In ${member.clockInTime ? new Date(member.clockInTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}`
                        : "Out"}
                    </span>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </main>

        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-xl border flex items-center gap-2.5 z-50 ${
                result.success
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-destructive text-destructive-foreground border-destructive"
              }`}
            >
              {result.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span className="text-xs font-semibold">{result.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Staff Detail + Clock In/Out
  if (step === "detail" && selectedStaff) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="bg-card border-b border-border px-4 sm:px-6 py-3.5 shrink-0">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => { setSelectedStaff(null); setStep("list"); setResult(null); }}
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-muted hover:bg-muted/80 transition-colors"
              >
                <ChevronRight className="w-4 h-4 rotate-180 text-foreground" />
              </button>
              <div>
                <h1 className="text-sm font-bold text-foreground">{hotel.name}</h1>
                <p className="text-[11px] font-medium text-primary">Staff Clock</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-card border border-border rounded-xl p-6 text-center space-y-5">
            <div className="space-y-2">
              <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center mx-auto">
                <span className="text-2xl font-bold text-foreground">{(selectedStaff.name || "?")[0]?.toUpperCase()}</span>
              </div>
              <h2 className="text-lg font-bold text-foreground">{selectedStaff.name || "Staff"}</h2>
              <div className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold ${ROLE_COLORS[selectedStaff.role] || "bg-muted text-muted-foreground"}`}>
                {ROLE_LABELS[selectedStaff.role] || selectedStaff.role}
              </div>
              <p className="text-xs text-muted-foreground">
                {selectedStaff.isClockedIn
                  ? `Clocked in at ${selectedStaff.clockInTime ? new Date(selectedStaff.clockInTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "today"}`
                  : "Not clocked in"}
              </p>
            </div>

            {selectedStaff.hasPin && (
              <div className="text-left space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Personal PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={staffPin}
                  onChange={(e) => setStaffPin(e.target.value)}
                  placeholder="••••"
                  maxLength={6}
                  autoFocus
                  className="w-full bg-background border border-border rounded-lg py-2.5 px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary tracking-[0.4em] font-mono text-center"
                />
              </div>
            )}

            {!selectedStaff.isClockedIn ? (
              <button
                type="button"
                onClick={() => clockMutation.mutate({ action: "in", id: selectedStaff.name || selectedStaff.userId || "", staffPinCode: staffPin })}
                disabled={clockMutation.isPending || (!!selectedStaff.hasPin && staffPin.trim().length < 4)}
                className="w-full bg-primary hover:opacity-90 text-primary-foreground rounded-xl py-4 px-6 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2.5"
              >
                {clockMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
                <span className="text-xs font-bold uppercase tracking-widest">Clock In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => clockMutation.mutate({ action: "out", id: selectedStaff.name || selectedStaff.userId || "", staffPinCode: staffPin })}
                disabled={clockMutation.isPending || (!!selectedStaff.hasPin && staffPin.trim().length < 4)}
                className="w-full bg-destructive hover:opacity-90 text-destructive-foreground rounded-xl py-4 px-6 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2.5"
              >
                {clockMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogOut className="w-5 h-5" />}
                <span className="text-xs font-bold uppercase tracking-widest">Clock Out</span>
              </button>
            )}
          </div>
        </main>

        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-xl border flex items-center gap-2.5 z-50 ${
                result.success
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-destructive text-destructive-foreground border-destructive"
              }`}
            >
              {result.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span className="text-xs font-semibold">{result.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return null;
}
