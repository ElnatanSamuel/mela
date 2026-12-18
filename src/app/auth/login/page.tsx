"use client";

import React, { useState, useRef, Suspense } from "react";
import { supabase } from "@/lib/supabase";
import {
  Lock,
  Mail,
  Loader2,
  ArrowRight,
  ShieldAlert,
  Eye,
  EyeOff,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { TonaLogo } from "@/components/TonaLogo";

function LoginContent() {
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) throw signInError;
      if (!data.user) throw new Error("No user found");

      try {
        sessionStorage.removeItem("tona-session-id");
      } catch {}

      const res = await fetch("/api/auth/me", { cache: "no-store" });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "No account role found for this user");
      }

      const { role } = await res.json();

      if (role === "platform_admin") {
        window.location.assign("/admin");
      } else if (role === "waiter") {
        window.location.assign("/dashboard/orders");
      } else {
        window.location.assign("/dashboard");
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Could not sign in. Check your details.";
      setError(message);
      setLoading(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="bg-card border border-border rounded-[6px] p-8 sm:p-10">
          <div className="flex flex-col items-center mb-8">
            <TonaLogo className="w-10 h-10 text-foreground mb-3" />
            <h1 className="text-2xl font-bold text-foreground tracking-tight uppercase">
              Tona
            </h1>
            <p className="text-foreground/70 text-[10px] font-bold uppercase tracking-[0.2em] mt-2">
              Sign in to your account
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            {reason === "session_expired" && !error && (
              <div
                role="status"
                className="bg-accent border border-primary/30 text-accent-foreground text-[11px] font-bold uppercase tracking-widest p-3.5 rounded-[4px] flex items-center gap-3"
              >
                <ShieldAlert className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>Session expired. Sign in again.</span>
              </div>
            )}

            {error && (
              <div
                ref={errorRef}
                role="alert"
                tabIndex={-1}
                className="bg-destructive/10 border border-destructive/40 text-destructive text-xs font-medium p-3.5 rounded-[4px] flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="w-2 h-2 bg-destructive rounded-full shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="block text-[10px] font-bold uppercase tracking-widest text-foreground/75 ml-0.5"
                >
                  Email
                </label>
                <div className="relative group">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-background border border-input rounded-[4px] py-3.5 pl-11 pr-4 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary transition-colors placeholder:text-muted-foreground"
                    placeholder="name@hotel.com"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="block text-[10px] font-bold uppercase tracking-widest text-foreground/75 ml-0.5"
                >
                  Password
                </label>
                <div className="relative group">
                  <Lock
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-background border border-input rounded-[4px] py-3.5 pl-11 pr-11 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary transition-colors placeholder:text-muted-foreground"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-[4px] text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground font-bold py-4 px-6 rounded-[4px] text-xs uppercase tracking-widest hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card transition-colors flex items-center justify-center gap-2.5 group active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight
                    className="w-4 h-4 motion-safe:group-hover:translate-x-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
