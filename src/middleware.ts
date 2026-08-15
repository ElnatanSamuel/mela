import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({
            name,
            value,
            ...options,
          });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: "",
            ...options,
          });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({
            name,
            value: "",
            ...options,
          });
        },
      },
    },
  );

  const isClock = request.nextUrl.pathname.startsWith("/auth/clock");
  const isKitchen = request.nextUrl.pathname.startsWith("/kitchen");
  const isWaiter = request.nextUrl.pathname.startsWith("/waiter");
  const isPayment = request.nextUrl.pathname.startsWith("/payment");

  // 0. Always allow public pages (no auth needed)
  if (isClock || isKitchen || isWaiter || isPayment) return response;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isDashboard = request.nextUrl.pathname.startsWith("/dashboard");
  const isAdmin = request.nextUrl.pathname.startsWith("/admin");
  const isDiagnostic = request.nextUrl.pathname === "/auth/diagnostic";

  if (isDiagnostic) return response;

  if (!user && (isDashboard || isAdmin)) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  if (user && isDashboard && !isAdmin) {
    try {
      const { data: hotelUser } = await supabase
        .from("hotel_users")
        .select("hotel_id, role")
        .eq("user_id", user.id)
        .limit(1)
        .single();

      if (hotelUser?.hotel_id) {
        const { data: hotel } = await supabase
          .from("hotels")
          .select("subscription_status, subscription_expires_at")
          .eq("id", hotelUser.hotel_id)
          .limit(1)
          .single();

        if (hotel) {
          const status = hotel.subscription_status;
          const expiresAt = hotel.subscription_expires_at;

          if (status === "cancelled") {
            return NextResponse.redirect(
              new URL("/dashboard/subscription?status=cancelled", request.url),
            );
          }

          if (
            expiresAt &&
            new Date(expiresAt) < new Date() &&
            status !== "active"
          ) {
            return NextResponse.redirect(
              new URL("/dashboard/subscription?status=expired", request.url),
            );
          }
        }
      }
    } catch {
      // Silently fail
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
