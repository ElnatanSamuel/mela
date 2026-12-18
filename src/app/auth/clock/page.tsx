"use client";

import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Clock, LogIn, LogOut, Loader2, Search, User, CheckCircle2, Building2, ArrowRight, ChevronLeft, Lock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { TonaLogo } from "@/components/TonaLogo";

interface StaffMember {
  id: string;
  userId?: string;
  name: string | null;
  role: string;
  hasPin?: boolean;
}

interface Hotel {
  id: string;
  name: string;
  slug: string;
}

export default function ClockPage() {
  const [hotelQuery2, setHotelQuery] = useState("");
  const [hotelId, setHotelId] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [hotelPin, setHotelPin] = useState("");
  const [pin, setPin] = useState("");
  const [needsPin, setNeedsPin] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; action?: string } | null>(null);
  const [step, setStep] = useState<"hotel" | "pin" | "clock">("hotel");

  const { data: hotels = [], isFetching: searchingHotel } = useQuery<Hotel[]>({
    queryKey: ["hotel-search", hotelQuery2],
    queryFn: () => fetch(`/api/hotels/lookup?q=${encodeURIComponent(hotelQuery2)}`).then((r) => r.json()),
    enabled: hotelQuery2.length > 1,
  });

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ["staff-list", hotelId],
    queryFn: async () => {
      const r = await fetch(`/api/staff/clock-by-name?hotelId=${encodeURIComponent(hotelId)}`);
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!hotelId && step === "clock",
  });

  const clockMutation = useMutation({
    mutationFn: async ({ action, identifier, pin }: { action: "in" | "out"; identifier: string; pin?: string }) => {
      const res = await fetch("/api/staff/clock-by-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, identifier, hotelId, ...(pin ? { pin } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Clock request failed");
      return { ...data, action };
    },
    onSuccess: (data) => {
      setResult({ success: true, message: `Clocked ${data.action === "in" ? "in" : "out"}`, action: data.action });
      setIdentifier("");
      setPin("");
      setNeedsPin(false);
      setTimeout(() => setResult(null), 4000);
    },
    onError: (err: Error) => {
      if (err.message.toLowerCase().includes("pin")) {
        setNeedsPin(true);
      }
      setResult({ success: false, message: err.message });
      setTimeout(() => setResult(null), 3000);
    },
  });

  const unlockMutation = useMutation({
    mutationFn: async (enteredPin: string) => {
      const res = await fetch("/api/auth/verify-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotelId, pin: enteredPin, type: "clock" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid clock PIN");
      return data;
    },
    onSuccess: () => {
      setHotelPin("");
      setStep("clock");
    },
    onError: (err: Error) => {
      setResult({ success: false, message: err.message });
      setTimeout(() => setResult(null), 3000);
    },
  });

  const selectHotel = (hotel: Hotel) => {
    setHotelId(hotel.id);
    setHotelName(hotel.name);
    setHotelPin("");
    setStep("pin");
  };

  const handleClock = (action: "in" | "out") => {
    if (!identifier.trim()) return;
    clockMutation.mutate({ action, identifier: identifier.trim(), pin: pin.trim() || undefined });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card px-4 sm:px-6 py-3.5 shrink-0">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            {(step === "pin" || step === "clock") && (
              <button
                type="button"
                onClick={() => { setStep("hotel"); setHotelId(""); setHotelName(""); setIdentifier(""); setHotelPin(""); }}
                className="p-2 -ml-2 hover:bg-muted rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-muted-foreground" />
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <TonaLogo className="w-7 h-7 text-foreground" />
              <div>
                <h1 className="text-sm font-bold text-foreground">Tona</h1>
                <p className="text-[11px] text-muted-foreground">
                  {step === "clock" ? hotelName : "Staff Clock"}
                </p>
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-card border border-border rounded-xl p-6">
          <AnimatePresence mode="wait">
            {/* Step 1: Hotel Selection */}
            {step === "hotel" && (
              <motion.div
                key="hotel"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className="space-y-5"
              >
                <div className="flex items-center gap-3 pb-3 border-b border-border">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-lg">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">Clock In / Out</h2>
                    <p className="text-xs text-muted-foreground">Select your hotel to begin</p>
                  </div>
                </div>

                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={hotelQuery2}
                    onChange={(e) => setHotelQuery(e.target.value)}
                    placeholder="Search hotel name..."
                    className="w-full bg-background border border-border rounded-lg py-2.5 pl-10 pr-10 text-sm font-medium focus:outline-none focus:border-primary text-foreground placeholder:text-muted-foreground transition-colors"
                    autoFocus
                  />
                  {searchingHotel && <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />}
                </div>

                {hotels.length > 0 && (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {hotels.map((hotel) => (
                      <button
                        key={hotel.id}
                        type="button"
                        onClick={() => selectHotel(hotel)}
                        className="w-full flex items-center gap-3 p-3 bg-muted/40 border border-border rounded-lg hover:border-primary transition-colors group text-left"
                      >
                        <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{hotel.name}</p>
                          <p className="text-xs text-muted-foreground">{hotel.slug}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* Step 2: Hotel Clock PIN */}
            {step === "pin" && (
              <motion.div
                key="pin"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className="space-y-5"
              >
                <div className="flex items-center gap-3 pb-3 border-b border-border">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-lg">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">{hotelName}</h2>
                    <p className="text-xs text-muted-foreground">Enter the hotel clock-in PIN</p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (hotelPin.trim()) unlockMutation.mutate(hotelPin.trim());
                  }}
                  className="space-y-4"
                >
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={hotelPin}
                    onChange={(e) => setHotelPin(e.target.value)}
                    placeholder="Enter hotel clock PIN"
                    className="w-full bg-background border border-border rounded-lg py-2.5 px-3.5 text-sm font-mono tracking-[0.4em] text-center focus:outline-none focus:border-primary text-foreground placeholder:tracking-normal placeholder:font-sans"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!hotelPin.trim() || unlockMutation.isPending}
                    className="w-full py-3 bg-primary text-primary-foreground rounded-lg text-xs font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {unlockMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                    Unlock Clock
                  </button>
                </form>
              </motion.div>
            )}

            {/* Step 3: Clock In/Out */}
            {step === "clock" && (
              <motion.div
                key="clock"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                className="space-y-5"
              >
                <div className="flex items-center gap-3 pb-3 border-b border-border">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-lg">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">Who are you?</h2>
                    <p className="text-xs text-muted-foreground">Type your name or tap below</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Your name or email..."
                      className="w-full bg-background border border-border rounded-lg py-2.5 pl-10 pr-4 text-sm font-medium focus:outline-none focus:border-primary text-foreground placeholder:text-muted-foreground transition-colors"
                      onKeyDown={(e) => { if (e.key === "Enter" && identifier.trim()) handleClock("in"); }}
                      autoFocus
                    />
                  </div>

                  {needsPin && (
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Personal PIN (4-6 digits)"
                      className="w-full bg-background border border-border rounded-lg py-2.5 px-4 text-sm font-mono tracking-[0.3em] focus:outline-none focus:border-primary text-foreground placeholder:text-muted-foreground transition-colors"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleClock("in")}
                    disabled={!identifier.trim() || clockMutation.isPending}
                    className="py-3 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    {clockMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                    Clock In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClock("out")}
                    disabled={!identifier.trim() || clockMutation.isPending}
                    className="py-3 bg-muted border border-border text-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-muted/80 transition-colors flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    {clockMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                    Clock Out
                  </button>
                </div>

                <AnimatePresence>
                  {result && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
                        result.success
                          ? "bg-primary/10 text-primary border-primary/20"
                          : "bg-destructive/10 text-destructive border-destructive/20"
                      }`}
                    >
                      {result.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Clock className="w-4 h-4 shrink-0" />}
                      {result.message}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Staff list */}
                {staff.length > 0 && (
                  <div className="border-t border-border pt-4 space-y-2.5">
                    <p className="text-xs font-medium text-muted-foreground">Or tap your name</p>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto">
                      {staff.map((s) => (
                        <button
                          key={s.id || s.userId || s.name}
                          type="button"
                          onClick={() => {
                            setIdentifier(s.name || s.userId || "");
                            setNeedsPin(Boolean(s.hasPin));
                            setPin("");
                          }}
                          className="w-full flex items-center gap-3 p-2.5 bg-muted/40 border border-border rounded-lg hover:border-primary transition-colors text-left"
                        >
                          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                            <User className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-foreground truncate">{s.name || "Staff"}</p>
                            <p className="text-[11px] text-muted-foreground capitalize">{s.role}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
