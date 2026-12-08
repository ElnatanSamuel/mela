import { jwtVerify, SignJWT } from "jose";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return new TextEncoder().encode(secret);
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
