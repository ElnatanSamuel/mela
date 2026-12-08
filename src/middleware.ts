import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isClock = pathname.startsWith("/auth/clock");
  const isKitchen = pathname.startsWith("/kitchen");
  const isWaiter = pathname.startsWith("/waiter");
  const isApi = pathname.startsWith("/api");
  const isSubscriptionPage = pathname.startsWith("/dashboard/subscription");
  const isAuth = pathname.startsWith("/auth");

  if (isClock || isKitchen || isWaiter || isApi || isSubscriptionPage || isAuth) {
    return NextResponse.next({
      request: {
        headers: request.headers,
      },
    });
  }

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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isDashboard = request.nextUrl.pathname.startsWith("/dashboard");
  const isAdmin = request.nextUrl.pathname.startsWith("/admin");

  if (!user && (isDashboard || isAdmin)) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  if (user && isDashboard && !isAdmin) {
    try {
      const { data: hotelUsersRows } = await supabase
        .from("hotel_users")
        .select("hotel_id, role")
        .eq("user_id", user.id)
        .limit(1);

      const hotelUser = hotelUsersRows?.[0];
      if (hotelUser?.hotel_id) {
        const { data: hotelRows } = await supabase
          .from("hotels")
          .select("subscription_status, subscription_expires_at")
          .eq("id", hotelUser.hotel_id)
          .limit(1);

        const hotel = hotelRows?.[0];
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
    } catch (err) {
      console.error("Middleware subscription check failed:", err);
      return NextResponse.redirect(
        new URL("/dashboard/subscription?status=error", request.url),
      );
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
