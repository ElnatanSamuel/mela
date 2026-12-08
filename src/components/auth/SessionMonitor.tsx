"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function SessionMonitor() {
  const router = useRouter();
  const registeredRef = useRef(false);

  useEffect(() => {
    const pathname = window.location.pathname;
    const isAuthRoute = pathname.startsWith("/admin") || pathname.startsWith("/dashboard");
    if (!isAuthRoute) return;

    const checkExistingSession = (sessionId: string) => {
      fetch(`/api/auth/sessions/${sessionId}`, { method: "PATCH" })
        .then(async (res) => {
          if (res.status === 404) {
            sessionStorage.removeItem("mela-session-id");
            await supabase.auth.signOut();
            window.location.href = "/auth/login?reason=session_expired";
          }
        })
        .catch(() => {});
    };

    // Register or heartbeat session once per browser tab session
    if (!registeredRef.current) {
      registeredRef.current = true;
      const existingSessionId = sessionStorage.getItem("mela-session-id");
      if (existingSessionId) {
        checkExistingSession(existingSessionId);
      } else {
        fetch("/api/auth/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.sessionId) {
              sessionStorage.setItem("mela-session-id", data.sessionId);
            }
          })
          .catch(() => {});
      }
    }

    const onFocus = () => {
      const sid = sessionStorage.getItem("mela-session-id");
      if (sid) checkExistingSession(sid);
    };
    window.addEventListener("focus", onFocus);
    const interval = setInterval(onFocus, 60_000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) {
        const isAuthRoute = window.location.pathname.startsWith("/admin") || window.location.pathname.startsWith("/dashboard");
        if (isAuthRoute) {
          window.location.href = "/auth/login?reason=session_expired";
        }
      }
    });

    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
      subscription.unsubscribe();
    };
  }, [router]);

  return null;
}
