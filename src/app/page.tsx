import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { TonaAmharic, TonaLogo } from "@/components/TonaLogo";
import {
  HotelFeaturesSection,
  ParallaxHeroStage,
} from "@/components/home/LandingStage";

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-stone-950 selection:bg-[#D94E1F] selection:text-white font-sans">
      {/* Clean White Header */}
      <header className="fixed top-0 inset-x-0 z-40 bg-white/85 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94E1F] rounded-lg"
          >
            <TonaLogo className="w-6 h-6 text-stone-950" />
            <span className="text-lg font-semibold tracking-tight text-stone-950">
              Tona
            </span>
            <span className="border-l border-stone-200 pl-2 hidden sm:inline-flex items-center text-stone-500">
              <TonaAmharic className="text-xs font-medium leading-none" />
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-600">
            <a href="#features" className="hover:text-stone-950 transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-stone-950 transition-colors">
              Workflow
            </a>
            <Link href="/subscribe" className="hover:text-stone-950 transition-colors">
              Add Your Hotel
            </Link>
            <Link href="/auth/login" className="hover:text-stone-950 transition-colors">
              Dashboard
            </Link>
          </nav>

          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c]"
          >
            Sign In
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <main>
        <ParallaxHeroStage />
        <HotelFeaturesSection />
      </main>

      {/* Modern Two-Tier Dark Ink Footer */}
      <footer className="bg-[#141413] text-stone-100 pt-16 pb-10 px-5 sm:px-8">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Top Tier: Brand Statement + Action */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-12 border-b border-white/10">
            <div className="space-y-2 max-w-md">
              <div className="flex items-center gap-2">
                <TonaLogo className="w-6 h-6 text-white" />
                <span className="text-lg font-semibold tracking-tight text-white">
                  Tona
                </span>
                <span className="border-l border-white/15 pl-2 inline-flex items-center text-stone-400">
                  <TonaAmharic className="text-xs font-medium leading-none" />
                </span>
              </div>
              <p className="text-sm text-stone-400 leading-relaxed">
                Built for Ethiopian hotels and restaurants. QR table menus,
                kitchen screens, and cash or account payments in one place.
              </p>
            </div>

            <Link
              href="/auth/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold uppercase tracking-wider transition-colors w-fit shrink-0"
            >
              Open Dashboard
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Middle Tier: Structured Links + Market Pill */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Platform
              </p>
              <ul className="space-y-2 text-stone-300">
                <li>
                  <a href="#features" className="hover:text-white transition-colors">
                    QR Menus
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-white transition-colors">
                    Kitchen Board
                  </a>
                </li>
                <li>
                  <a href="#workflow" className="hover:text-white transition-colors">
                    Service Workflow
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Portals
              </p>
              <ul className="space-y-2 text-stone-300">
                <li>
                  <Link href="/auth/login" className="hover:text-white transition-colors">
                    Manager Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/auth/clock" className="hover:text-white transition-colors">
                    Staff Clock In/Out
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Basics
              </p>
              <ul className="space-y-2 text-stone-300">
                <li>Cash &amp; Account Pay</li>
                <li>15% VAT &amp; Service</li>
                <li>Fasting Day Menus</li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Region
              </p>
              <p className="text-stone-300">Addis Ababa, Ethiopia</p>
              <span className="inline-block px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-[11px] font-medium text-stone-300">
                English &amp; Amharic
              </span>
            </div>
          </div>

          {/* Bottom Tier */}
          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
            <span>© {new Date().getFullYear()} Tona Hospitality.</span>
            <span>Built for Ethiopian hotels &amp; restaurants.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
