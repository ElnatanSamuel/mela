import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { signKitchenSession, verifyPinMatch } from "@/lib/kitchen-auth";
import {
  getClientIp,
  checkPinRateLimit,
  recordPinFailure,
  clearPinFailures,
} from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const { token, hotelId, pin, type } = await req.json();

    if ((!token && !(type === "clock" && hotelId)) || !pin || !type) {
      return NextResponse.json({ error: "Token, PIN, and type are required" }, { status: 400 });
    }

    if (type !== "clock" && type !== "kitchen") {
      return NextResponse.json({ error: "Type must be 'clock' or 'kitchen'" }, { status: 400 });
    }

    const whereHotel = token
      ? type === "clock"
        ? eq(hotels.clockToken, token)
        : eq(hotels.kitchenToken, token)
      : and(eq(hotels.id, hotelId), eq(hotels.status, "approved"));

    // Find hotel by the token column matching the requested type (or approved hotelId for clock)
    const [hotel] = await db
      .select({ id: hotels.id, name: hotels.name, settings: hotels.settings })
      .from(hotels)
      .where(whereHotel)
      .limit(1);

    if (!hotel) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    const rateKey = `hotel-pin:${type}:${getClientIp(req)}:${hotel.id}`;
    if (!checkPinRateLimit(rateKey)) {
      return NextResponse.json(
        { error: "Too many failed PIN attempts. Try again later." },
        { status: 429 }
      );
    }

    const settings = (hotel.settings as any) || {};
    const correctPin = type === "clock" ? settings.clockPin : settings.kitchenPin;

    if (!verifyPinMatch(correctPin, pin)) {
      recordPinFailure(rateKey);
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    clearPinFailures(rateKey);

    const sessionToken = await signKitchenSession({
      hotelId: hotel.id,
      hotelName: hotel.name,
      staffName: type === "kitchen" ? "Kitchen Staff" : "Clock Kiosk",
      role: type === "kitchen" ? "kitchen" : "clock",
    });

    const response = NextResponse.json({
      success: true,
      hotelId: hotel.id,
      hotelName: hotel.name,
    });

    response.cookies.set("kitchen-session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (err: any) {
    console.error("PIN verify error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
