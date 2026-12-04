import { jwtVerify, SignJWT } from "jose";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return new TextEncoder().encode(secret);
}

export async function getKitchenSession(req: Request): Promise<{ hotelId: string } | null> {
  try {
    const cookieHeader = req.headers.get("cookie") || "";
    const cookies = Object.fromEntries(
      cookieHeader.split(";").map((c) => {
        const [key, ...val] = c.trim().split("=");
        return [key, val.join("=")];
      })
    );
    const token = cookies["kitchen-session"];
    if (!token) return null;
    const { payload } = await jwtVerify(token, getJwtSecret());
    return { hotelId: payload.hotelId as string };
  } catch {
    return null;
  }
}

export async function signKitchenSession(payload: {
  hotelId: string;
  hotelName: string;
  staffName: string;
  role: string;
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
