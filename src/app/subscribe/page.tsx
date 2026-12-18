import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { TonaAmharic, TonaLogo } from "@/components/TonaLogo";
import { SubscribeSection } from "@/components/home/SubscribeSection";

export default function SubscribePage() {
  return (
    <div className="min-h-screen bg-white text-stone-950 selection:bg-[#D94E1F] selection:text-white font-sans">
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

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c]"
            >
              Sign In
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="pt-16">
        <SubscribeSection />
      </main>
    </div>
  );
}
