import crypto from "crypto";
import { jwtVerify, SignJWT } from "jose";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return new TextEncoder().encode(secret);
}

const PIN_HASH_PREFIX = "hmac:";

/** Hash a 4-6 digit PIN deterministically with HMAC-SHA256 using JWT_SECRET. */
export function hashPin(pin: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  const digest = crypto
    .createHmac("sha256", secret)
    .update(pin.trim())
    .digest("hex");
  return `${PIN_HASH_PREFIX}${digest}`;
}

/** Constant-time PIN check supporting both hashed ("hmac:...") and legacy plaintext PINs. */
export function verifyPinMatch(
  stored: string | null | undefined,
  candidate: string
): boolean {
  if (!stored || !candidate) return false;
  const trimmed = candidate.trim();
  const expected = stored.startsWith(PIN_HASH_PREFIX)
    ? hashPin(trimmed)
    : trimmed;
  const a = Buffer.from(stored, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const OPERATIONAL_KIOSK_ROLES = new Set([
  "kitchen",
  "chef",
  "waiter",
  "biller",
  "manager",
  "owner",
  "platform_admin",
]);

/** Returns true only for kiosk/staff roles allowed to view or update orders and requests (never "clock"). */
export function isOperationalKioskRole(role?: string | null): boolean {
  return Boolean(role && OPERATIONAL_KIOSK_ROLES.has(role));
}

export async function signGuestOrderToken(
  orderId: string,
  hotelId: string
): Promise<string> {
  return new SignJWT({ purpose: "guest_order", orderId, hotelId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("24h")
    .setIssuedAt()
    .sign(getJwtSecret());
}

export async function verifyGuestOrderToken(
  token: string | undefined,
  orderId: string,
  hotelId: string
): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return (
      payload.purpose === "guest_order" &&
      payload.orderId === orderId &&
      payload.hotelId === hotelId
    );
  } catch {
    return false;
  }
}

export interface KitchenSession {
  hotelId: string;
  userId?: string;
  role?: string;
  staffName?: string;
  hotelName?: string;
}

export async function verifyKitchenSessionToken(
  token: string | undefined
): Promise<KitchenSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      payload.purpose === "hotel_invite" ||
      typeof payload.hotelId !== "string" ||
      !payload.hotelId
    ) {
      return null;
    }
    return {
      hotelId: payload.hotelId,
      userId: typeof payload.userId === "string" ? payload.userId : undefined,
      role: typeof payload.role === "string" ? payload.role : undefined,
      staffName: typeof payload.staffName === "string" ? payload.staffName : undefined,
      hotelName: typeof payload.hotelName === "string" ? payload.hotelName : undefined,
    };
  } catch {
    return null;
  }
}

export async function getKitchenSession(req: Request): Promise<KitchenSession | null> {
  try {
    const cookieHeader = req.headers.get("cookie") || "";
    const cookies = Object.fromEntries(
      cookieHeader.split(";").map((c) => {
        const [key, ...val] = c.trim().split("=");
        return [key, val.join("=")];
      })
    );
    return verifyKitchenSessionToken(cookies["kitchen-session"]);
  } catch {
    return null;
  }
}

export async function signKitchenSession(payload: {
  hotelId: string;
  hotelName: string;
  staffName: string;
  role: string;
  userId?: string;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("12h")
    .setIssuedAt()
    .sign(getJwtSecret());
}

export async function signInviteToken(email: string): Promise<string> {
  return new SignJWT({ purpose: "hotel_invite", email: email.trim().toLowerCase() })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .setIssuedAt()
    .sign(getJwtSecret());
}

export async function verifyInviteToken(token: string): Promise<{ email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.purpose !== "hotel_invite" || typeof payload.email !== "string") {
      return null;
    }
    return { email: payload.email };
  } catch {
    return null;
  }
}
