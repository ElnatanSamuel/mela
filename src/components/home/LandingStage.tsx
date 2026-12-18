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
  ChefHat,
  CreditCard,
  QrCode,
} from "lucide-react";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const FEATURES = [
  {
    step: "01",
    icon: QrCode,
    title: "QR menus in English & Amharic",
    description:
      "Guests scan the code on their table and order straight from their phone. Highlight fasting dishes and let guests add extras or promo codes.",
  },
  {
    step: "02",
    icon: ChefHat,
    title: "Live kitchen screen & tickets",
    description:
      "New orders pop up on the kitchen screen right away and print a ticket, while recipe ingredients update automatically in your stock list.",
  },
  {
    step: "03",
    icon: CreditCard,
    title: "Waiter tables & fast checkout",
    description:
      "Assign tables to each waiter so their screen stays focused. Guests pay in cash or transfer to your hotel account with receipt upload.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Guest scans the table QR",
    detail:
      "The menu opens on their phone in English or Amharic, with fasting dishes easy to find.",
  },
  {
    step: "02",
    title: "Kitchen gets the ticket",
    detail:
      "Cooks see every item on their screen and the printer prints a ticket while stock updates.",
  },
  {
    step: "03",
    title: "Waiter brings the food",
    detail:
      "The waiter assigned to that table gets pinged when dishes are ready or a guest asks for help.",
  },
  {
    step: "04",
    title: "Guest pays by cash or account",
    detail:
      "Bills include 15% VAT and service charge. Guests pay in cash or send to your bank or mobile account.",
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

  const textY = useTransform(smooth, [0, 1], reduceMotion ? [0, 0] : [0, 40]);
  const dashboardY = useTransform(smooth, [0, 1], reduceMotion ? [0, 0] : [0, -24]);
  const phoneY = useTransform(smooth, [0, 1], reduceMotion ? [0, 0] : [0, -80]);

  return (
    <section
      ref={heroRef}
      className="relative pt-24 sm:pt-32 pb-16 sm:pb-24 overflow-hidden bg-white border-b border-stone-200/80 font-sans"
    >
      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8">
        <motion.div
          style={{ y: textY }}
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="max-w-2xl mx-auto text-center space-y-4"
        >
          <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-[-0.025em] leading-[1.1] text-stone-950">
            QR menus and live orders for your hotel.
          </h1>

          <p className="text-base sm:text-lg text-stone-600 max-w-lg mx-auto leading-relaxed">
            Guests scan and order from their table. Your kitchen and waiters
            see every order right away.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/subscribe"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white text-sm font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] focus-visible:ring-offset-2"
            >
              Add Your Hotel
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 border border-stone-200 text-stone-900 text-sm font-semibold transition-colors"
            >
              Open Dashboard
            </Link>
          </div>
        </motion.div>

        <div className="relative mt-14 sm:mt-16 max-w-5xl mx-auto pb-8 lg:pb-12">
          <motion.div
            style={{ y: dashboardY }}
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.12, ease: EASE_OUT }}
            className="lg:mr-20 bg-white rounded-2xl border border-stone-200/90 shadow-[0_32px_80px_-24px_rgba(20,18,16,0.16)] overflow-hidden"
          >
            <div className="h-8 px-4 flex items-center gap-1.5 border-b border-stone-200/80 bg-[#f7f8fa]">
              <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
              <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
              <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
              <span className="ml-3 text-[11px] font-medium text-stone-500">
                Tona Manager Dashboard
              </span>
            </div>
            <img
              src="/screenshots/dashboard.png?v=3"
              alt="Tona manager dashboard"
              className="w-full h-auto block"
            />
          </motion.div>

          <motion.div
            style={{ y: phoneY }}
            initial={reduceMotion ? false : { opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: EASE_OUT }}
            className="mt-8 lg:mt-0 w-[268px] mx-auto lg:mx-0 lg:w-[276px] lg:absolute lg:right-0 lg:-bottom-6 z-20 relative"
          >
            {/* Side hardware buttons */}
            <span aria-hidden="true" className="absolute -left-[3px] top-20 w-[3px] h-5 rounded-l-sm bg-stone-700" />
            <span aria-hidden="true" className="absolute -left-[3px] top-28 w-[3px] h-9 rounded-l-sm bg-stone-700" />
            <span aria-hidden="true" className="absolute -left-[3px] top-40 w-[3px] h-9 rounded-l-sm bg-stone-700" />
            <span aria-hidden="true" className="absolute -right-[3px] top-32 w-[3px] h-14 rounded-r-sm bg-stone-700" />

            {/* Outer titanium chassis */}
            <div className="rounded-[44px] p-[9px] bg-gradient-to-b from-stone-800 via-stone-900 to-stone-950 ring-1 ring-stone-700/80 shadow-[0_35px_80px_-15px_rgba(0,0,0,0.45)]">
              {/* Inner glass screen (iPhone 19.5:9 proportions) */}
              <div className="relative aspect-[9/19.5] flex flex-col rounded-[36px] overflow-hidden bg-white ring-1 ring-black/30">
                {/* iPhone status bar + Dynamic Island */}
                <div className="relative h-8 shrink-0 px-5 bg-[#fafaf9] flex items-center justify-between text-[10px] font-semibold text-stone-900 select-none">
                  <span>11:41</span>
                  <div className="absolute left-1/2 -translate-x-1/2 top-1.5 w-[78px] h-[20px] rounded-full bg-stone-950 flex items-center justify-end pr-2 shadow-inner">
                    <span className="w-2 h-2 rounded-full bg-stone-800 ring-1 ring-stone-700/70" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-end gap-[1.5px] h-2.5">
                      <span className="w-[2px] h-1 bg-stone-900 rounded-full" />
                      <span className="w-[2px] h-1.5 bg-stone-900 rounded-full" />
                      <span className="w-[2px] h-2 bg-stone-900 rounded-full" />
                      <span className="w-[2px] h-2.5 bg-stone-900 rounded-full" />
                    </span>
                    <span className="w-4 h-2 rounded-[3px] border border-stone-900/80 p-[1px] flex items-center">
                      <span className="w-full h-full bg-stone-900 rounded-[1px]" />
                    </span>
                  </div>
                </div>

                <div className="relative flex-1 min-h-0 overflow-hidden">
                  <img
                    src="/screenshots/guest-menu.png?v=4"
                    alt="Tona guest QR menu on mobile"
                    className="w-full h-full object-cover object-top block"
                  />
                </div>

                {/* Home indicator */}
                <div className="h-4 shrink-0 bg-white/95 flex items-center justify-center">
                  <span className="w-24 h-1 rounded-full bg-stone-900/25" />
                </div>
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
      <section id="features" className="bg-white py-20 sm:py-28 px-5 sm:px-8 font-sans">
        <div className="max-w-6xl mx-auto space-y-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-[#ea580c]">
                What you get
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-stone-950 leading-tight">
                Everything your floor and kitchen staff need on a busy shift.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-stone-600 max-w-md leading-relaxed">
              Easy for guests to order, clear for cooks on the pass, and simple
              to close out at the end of the night.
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
                  className="group rounded-2xl bg-[#FAF8F5] border border-stone-200/80 p-7 space-y-5 hover:border-[#ea580c]/50 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-11 h-11 rounded-xl bg-white border border-stone-200 text-[#ea580c] flex items-center justify-center shadow-xs group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] transition-colors">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-bold text-stone-400">
                      {feat.step}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-bold tracking-[-0.02em] text-stone-950">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-stone-600 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="workflow"
        className="bg-[#FAF8F5] border-y border-stone-200/80 py-20 sm:py-28 px-5 sm:px-8 font-sans"
      >
        <div className="max-w-6xl mx-auto space-y-14">
          <div className="max-w-xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-[#ea580c]">
              How a meal goes
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-stone-950 leading-tight">
              Four steps from table scan to closing the bill.
            </h2>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: idx * 0.07, ease: EASE_OUT }}
                className="bg-white rounded-2xl border border-stone-200/80 p-6 flex flex-col justify-between space-y-6 hover:border-stone-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md bg-[#fff7ed] text-[#ea580c] text-xs font-bold">
                    Step {item.step}
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-bold tracking-[-0.015em] text-stone-950">
                    {item.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-[#141210] text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#ea580c]/20 blur-3xl"
            />
            <div className="relative space-y-2 max-w-xl">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em]">
                Ready to run Tona at your hotel?
              </h3>
              <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                Set up your menu, table QR codes, and kitchen screen in just a
                few minutes.
              </p>
            </div>
            <div className="relative flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/subscribe"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-semibold transition-colors"
              >
                Add Your Hotel
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
              >
                Open Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
