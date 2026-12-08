import Link from "next/link";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { MelaLogo } from "@/components/MelaLogo";
import {
  HotelFeaturesSection,
  ParallaxHeroStage,
} from "@/components/home/LandingStage";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-bricolage",
});

export default function Home() {
  return (
    <div
      className={`${plusJakarta.variable} ${bricolage.variable} min-h-screen bg-white text-stone-950 selection:bg-[#D94E1F] selection:text-white [font-family:var(--font-jakarta),sans-serif]`}
    >
      {/* Clean White Header */}
      <header className="fixed top-0 inset-x-0 z-40 bg-white/85 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94E1F] rounded-lg"
          >
            <MelaLogo className="w-8 h-8 text-stone-950" />
            <span className="text-xl font-extrabold tracking-[-0.03em] text-stone-950 [font-family:var(--font-bricolage),sans-serif]">
              Mela
            </span>
            <span className="text-xs text-stone-400 border-l border-stone-200 pl-2 hidden sm:inline">
              መላ
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-600">
            <a href="#features" className="hover:text-stone-950 transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-stone-950 transition-colors">
              Workflow
            </a>
            <Link href="/auth/login" className="hover:text-stone-950 transition-colors">
              Dashboard
            </Link>
          </nav>

          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-950 hover:bg-[#D94E1F] text-white text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94E1F]"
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
              <div className="flex items-center gap-2.5">
                <MelaLogo className="w-8 h-8 text-white" />
                <span className="text-2xl font-extrabold tracking-[-0.03em] text-white [font-family:var(--font-bricolage),sans-serif]">
                  Mela
                </span>
                <span className="text-xs text-stone-400 border-l border-white/15 pl-2">
                  መላ
                </span>
              </div>
              <p className="text-sm text-stone-400 leading-relaxed">
                Hospitality dining software for Ethiopian hotels—bilingual QR
                menus, live kitchen boards, and Chapa ETB settlements.
              </p>
            </div>

            <Link
              href="/auth/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-[#D94E1F] text-stone-950 hover:text-white text-xs font-bold uppercase tracking-wider transition-colors w-fit shrink-0"
            >
              Open Dashboard
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Middle Tier: Structured Links + Market Pill */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-stone-400">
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
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-stone-400">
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
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Compliance
              </p>
              <ul className="space-y-2 text-stone-300">
                <li>Chapa ETB Verified</li>
                <li>15% VAT &amp; Service</li>
                <li>Fasting Day Support</li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Region
              </p>
              <p className="text-stone-300">Addis Ababa, Ethiopia</p>
              <span className="inline-block px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-mono text-[11px] text-stone-300">
                English · አማርኛ
              </span>
            </div>
          </div>

          {/* Bottom Tier */}
          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
            <span>© {new Date().getFullYear()} Mela Hospitality.</span>
            <span>Built for Ethiopian hotels &amp; restaurants.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
