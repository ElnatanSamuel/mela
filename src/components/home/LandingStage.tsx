"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Building2,
  ChefHat,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  LayoutDashboard,
  Package,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  UtensilsCrossed,
} from "lucide-react";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const STAT_CARDS = [
  { label: "Today's Sales", value: "184,950 ETB", icon: TrendingUp },
  { label: "Guests Served", value: "64", icon: Users },
  { label: "Orders Taken", value: "42", icon: ShoppingBag },
  { label: "Avg Ticket", value: "4,403 ETB", icon: DollarSign },
];

const WEEK_BARS = [
  { day: "MON", h: "42%" },
  { day: "TUE", h: "58%" },
  { day: "WED", h: "50%" },
  { day: "THU", h: "72%" },
  { day: "FRI", h: "88%" },
  { day: "SAT", h: "100%" },
  { day: "SUN", h: "78%" },
];

const FEATURES = [
  {
    icon: QrCode,
    title: "Bilingual QR table menus",
    description:
      "Guests scan at the table and order in English or Amharic with modifiers, fasting day banners, and promo code validation.",
  },
  {
    icon: ChefHat,
    title: "Live kitchen board & stock",
    description:
      "Confirmed orders fire directly to the Kitchen Display and thermal printer while SQL deducts recipe ingredients atomically.",
  },
  {
    icon: CreditCard,
    title: "Waiter sections & Chapa ETB",
    description:
      "Assign sections so waiters only see their tables, while Chapa callbacks verify currency and exact ETB totals with 15% VAT.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Guest scans table QR",
    detail: "Opens the mobile menu in EN or አማ with fasting options prioritized.",
  },
  {
    step: "02",
    title: "Kitchen board & auto-print",
    detail: "Order hits the KDS immediately and deducts recipe stock in SQL.",
  },
  {
    step: "03",
    title: "Waiter section alert",
    detail: "Assigned server gets pinged when dishes are ready or bill is requested.",
  },
  {
    step: "04",
    title: "Chapa ETB settlement",
    detail: "15% VAT and exact Birr total verified before closing the table.",
  },
];

export function ParallaxHeroStage() {
  const heroRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const textY = useTransform(smooth, [0, 1], reduceMotion ? [0, 0] : [0, 44]);
  const dashboardY = useTransform(smooth, [0, 1], reduceMotion ? [0, 0] : [0, -28]);
  const phoneY = useTransform(smooth, [0, 1], reduceMotion ? [0, 0] : [0, -85]);

  return (
    <section
      ref={heroRef}
      className="relative pt-28 sm:pt-36 pb-20 sm:pb-28 overflow-hidden bg-white border-b border-stone-200/80"
    >
      {/* Subtle warm hospitality top wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(234,88,12,0.07),rgba(245,158,11,0.04)_45%,transparent_75%)]"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8">
        {/* Centered Hero Copy */}
        <motion.div
          style={{ y: textY }}
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="max-w-3xl mx-auto text-center space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF6F0] border border-stone-200 text-xs font-semibold text-stone-700">
            <Sparkles className="w-3.5 h-3.5 text-[#D94E1F]" />
            Built for Ethiopian Hotels &amp; Dining Rooms
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-[-0.035em] leading-[1.06] text-stone-950">
            Warm hospitality,{" "}
            <span className="text-[#D94E1F]">run in real time.</span>
          </h1>

          <p className="text-base sm:text-lg text-stone-600 max-w-2xl mx-auto leading-relaxed">
            Bilingual QR menus, live kitchen boards, waiter sections, and
            verified Chapa ETB settlements—built for multi-branch hotel teams.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-stone-950 hover:bg-[#D94E1F] text-white text-sm font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94E1F] focus-visible:ring-offset-2"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FAF6F0] hover:bg-stone-200/70 border border-stone-200 text-stone-800 text-sm font-semibold transition-colors"
            >
              Explore Platform
            </a>
          </div>
        </motion.div>

        {/* Authentic Mela Dashboard + Overlapping Guest Phone Menu (Parallax) */}
        <div className="relative mt-14 sm:mt-16 max-w-5xl mx-auto pb-8 lg:pb-10">
          {/* Real Mela Dashboard Frame */}
          <motion.div
            style={{ y: dashboardY }}
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.12, ease: EASE_OUT }}
            className="lg:mr-20 bg-[#171717] text-[#d1d5db] rounded-2xl border border-[#333333] shadow-[0_32px_80px_-24px_rgba(28,25,23,0.28)] overflow-hidden"
          >
            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Actual DashboardSidebar Replica */}
              <div className="hidden md:flex md:col-span-3 flex-col justify-between bg-[#1F1F1F] border-r border-[#333333] p-5">
                <div>
                  <div className="flex items-center gap-2 mb-7">
                    <span className="text-base font-black tracking-tighter uppercase text-white">
                      Mela
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-widest text-neutral-400 border border-[#333333] px-1.5 py-0.5 rounded-[4px]">
                      Hotel
                    </span>
                  </div>

                  <nav className="space-y-1 text-xs font-bold">
                    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] bg-orange-500/10 text-orange-500">
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      Dashboard
                    </div>
                    <div className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-neutral-400">
                      <span className="flex items-center gap-2.5">
                        <ClipboardList className="w-3.5 h-3.5" />
                        Orders
                      </span>
                      <span className="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">
                        4
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-neutral-400">
                      <ChefHat className="w-3.5 h-3.5" />
                      Kitchen
                    </div>
                    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-neutral-400">
                      <UtensilsCrossed className="w-3.5 h-3.5" />
                      Menu
                    </div>
                    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-neutral-400">
                      <QrCode className="w-3.5 h-3.5" />
                      Tables
                    </div>
                    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-neutral-400">
                      <Package className="w-3.5 h-3.5" />
                      Inventory
                    </div>
                    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-neutral-400">
                      <Building2 className="w-3.5 h-3.5" />
                      Branches
                    </div>
                  </nav>
                </div>

                <div className="pt-4 border-t border-[#333333] flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-blue-400">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  Bole Main
                </div>
              </div>

              {/* Actual OverviewStats + Weekly Chart Replica */}
              <div className="md:col-span-9 p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="text-sm font-black text-white tracking-tighter uppercase">
                    Overview
                  </h2>
                  <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest mt-0.5">
                    Today&apos;s numbers
                  </p>
                </div>

                {/* 4 Real Stat Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {STAT_CARDS.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="bg-[#1F1F1F] border border-[#333333] rounded-[6px] p-3.5"
                      >
                        <div className="flex justify-between items-start">
                          <div className="p-1.5 rounded-[4px] border border-[#333333] bg-[#1a1a1a]">
                            <Icon className="w-3.5 h-3.5 text-orange-500" />
                          </div>
                          <span className="text-[8px] font-black text-neutral-400 uppercase tracking-widest bg-[#1a1a1a] px-1.5 py-0.5 rounded-[4px] border border-[#333333]">
                            Today
                          </span>
                        </div>
                        <div className="mt-3">
                          <p className="text-[9px] font-black text-neutral-400 uppercase tracking-[0.14em]">
                            {stat.label}
                          </p>
                          <p className="text-sm sm:text-base font-black text-white tracking-tight tabular-nums mt-0.5">
                            {stat.value}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Weekly Revenue Chart Card */}
                <div className="bg-[#1F1F1F] border border-[#333333] rounded-[6px] p-5">
                  <div className="flex justify-between items-center mb-5">
                    <div>
                      <p className="text-[9px] font-black text-neutral-400 uppercase tracking-[0.15em]">
                        Revenue
                      </p>
                      <p className="text-sm font-black text-white tracking-tighter uppercase">
                        This Week
                      </p>
                    </div>
                    <BarChart3 className="w-4 h-4 text-neutral-400" />
                  </div>

                  <div className="h-36 flex items-end gap-3 pt-2 border-b border-[#333333] pb-2">
                    {WEEK_BARS.map((bar) => (
                      <div
                        key={bar.day}
                        className="flex-1 flex flex-col items-center justify-end h-full gap-2"
                      >
                        <div
                          style={{ height: bar.h }}
                          className="w-full max-w-[34px] rounded-t-[4px] bg-[#4d8bf5]"
                        />
                        <span className="text-[9px] font-black tracking-widest text-neutral-400">
                          {bar.day}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Overlapping Real GuestMenu Phone Preview (Scroll Parallax) */}
          <motion.div
            style={{ y: phoneY }}
            initial={reduceMotion ? false : { opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: EASE_OUT }}
            className="mt-6 lg:mt-0 lg:w-[290px] lg:absolute lg:right-0 lg:-bottom-4 z-20 bg-[#FAF9F6] text-stone-900 rounded-[28px] border-[5px] border-stone-900 shadow-[0_30px_70px_-15px_rgba(0,0,0,0.35)] overflow-hidden"
          >
            {/* Phone Notch Bar */}
            <div className="bg-white px-4 pt-3 pb-2.5 border-b border-stone-200/80 flex items-center justify-between">
              <div>
                <p className="text-xs font-black tracking-tight text-stone-900">
                  Habesha Palace
                </p>
                <p className="text-[10px] font-semibold text-stone-400">
                  Table 04 · Dine-in
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[10px] font-bold text-stone-700">
                EN / አማ
              </span>
            </div>

            <div className="p-3.5 space-y-3">
              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-300" />
                <div className="w-full bg-white border border-stone-200 rounded-xl py-2 pl-8 pr-3 text-[11px] text-stone-400">
                  Search menu...
                </div>
              </div>

              {/* Fasting Banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                <p className="text-[10px] font-bold text-amber-800 leading-tight">
                  የጾም ቀን — Fasting options shown first.
                </p>
              </div>

              {/* Meal Deals Card */}
              <div className="bg-stone-900 text-white rounded-xl p-3.5 space-y-2">
                <div className="flex items-start justify-between">
                  <span className="text-[11px] font-black uppercase tracking-tight">
                    Habesha Feast Combo
                  </span>
                  <span className="bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase">
                    Save 120 ETB
                  </span>
                </div>
                <p className="text-[10px] text-white/60">
                  1× Kitfo Special · 1× Doro Wat · 2× Tej
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-black tabular-nums">
                    1,480 ETB
                  </span>
                  <span className="bg-white text-stone-900 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase">
                    Add
                  </span>
                </div>
              </div>

              {/* Category Pills */}
              <div className="flex gap-1.5 overflow-hidden">
                <span className="px-3 py-1 rounded-full bg-stone-900 text-white text-[10px] font-bold">
                  All
                </span>
                <span className="px-3 py-1 rounded-full bg-white border border-stone-200 text-stone-500 text-[10px] font-bold">
                  Traditional
                </span>
                <span className="px-3 py-1 rounded-full bg-white border border-stone-200 text-stone-500 text-[10px] font-bold">
                  Drinks
                </span>
              </div>

              {/* Menu Item */}
              <div className="bg-white border border-stone-200/80 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-stone-900">Kitfo Special</p>
                  <p className="text-[10px] text-stone-500">ክትፎ ስፔሻል · 680 ETB</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[10px] font-bold">
                  + Add
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export function HotelFeaturesSection() {
  const reduceMotion = useReducedMotion();

  return (
    <>
      {/* Section 2: Core Capabilities */}
      <section id="features" className="bg-white py-20 sm:py-28 px-5 sm:px-8">
        <div className="max-w-6xl mx-auto space-y-14">
          <div className="max-w-2xl space-y-4">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#D94E1F]">
              Built for Hospitality
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-stone-950 leading-tight">
              Everything your dining room needs, from table scan to settlement.
            </h2>
            <p className="text-base text-stone-600 leading-relaxed">
              Designed for multi-branch hotels and restaurants—fast for guests,
              calm for the kitchen, and clear for accounting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, delay: idx * 0.08, ease: EASE_OUT }}
                  className="rounded-2xl bg-[#FAF8F5] border border-stone-200/80 p-7 space-y-4 hover:border-[#D94E1F]/40 transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-[#D94E1F] flex items-center justify-center shadow-xs">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="text-lg font-bold text-stone-950">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {feat.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Service Flow & Multi-Branch Operations */}
      <section
        id="workflow"
        className="bg-[#FAF8F5] border-y border-stone-200/80 py-20 sm:py-28 px-5 sm:px-8"
      >
        <div className="max-w-6xl mx-auto space-y-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#D94E1F]">
                Service Workflow
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-stone-950 leading-tight">
                How every order moves from table to ledger.
              </h2>
            </div>
            <Link
              href="/auth/clock"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-700 hover:text-[#D94E1F] transition-colors"
            >
              <Clock className="w-4 h-4 text-[#D94E1F]" />
              Staff Clock Terminal
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: idx * 0.07, ease: EASE_OUT }}
                className="bg-white rounded-2xl border border-stone-200/80 p-6 flex flex-col justify-between space-y-6"
              >
                <span className="font-mono text-xs font-bold text-[#D94E1F]">
                  {item.step}
                </span>
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-stone-950">
                    {item.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Warm Charcoal Hotel CTA Banner */}
          <div className="rounded-2xl bg-[#1C1917] text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2 max-w-xl">
              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to bring Mela to your hotel?
              </h3>
              <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                Launch bilingual QR menus, live kitchen boards, and verified
                Chapa ETB payments across every branch.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D94E1F] hover:bg-[#ea580c] text-white text-sm font-semibold transition-colors"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/auth/clock"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition-colors"
              >
                Staff Clock
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
