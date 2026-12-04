import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotelUsers } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) {
      if (v.resetAt <= now) attempts.delete(k);
    }
  }
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < MAX_ATTEMPTS;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function POST(req: Request) {
  try {
    const { hotelId, pin } = await req.json();

    if (!hotelId || !pin) {
      return NextResponse.json({ error: "hotelId and pin required" }, { status: 400 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const rateKey = `${ip}:${hotelId}`;
    if (!checkRateLimit(rateKey)) {
      return NextResponse.json({ error: "Too many failed PIN attempts. Try again later." }, { status: 429 });
    }

    const pinStr = pin.toString().trim();
    if (pinStr.length < 4 || pinStr.length > 6) {
      return NextResponse.json({ error: "PIN must be 4-6 digits" }, { status: 400 });
    }

    const [staff] = await db
      .select({ userId: hotelUsers.userId, name: hotelUsers.name, role: hotelUsers.role })
      .from(hotelUsers)
      .where(and(eq(hotelUsers.hotelId, hotelId), eq(hotelUsers.pin, pinStr)))
      .limit(1);

    if (!staff) {
      recordFailure(rateKey);
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    attempts.delete(rateKey);
    const roleInfo = await getUserRole().catch(() => null);
    if (roleInfo?.hotelId === hotelId) {
      return NextResponse.json(staff);
    }

    return NextResponse.json({ name: staff.name, role: staff.role });
  } catch (error) {
    console.error("Staff PIN verify error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
