import { NextResponse } from "next/server";
import { getUserRole } from "@/lib/auth-utils";
import { signInviteToken } from "@/lib/kitchen-auth";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { email } = await req.json();
  if (!email || typeof email !== "string" || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
  }

  const token = await signInviteToken(email);
  const host = req.headers.get("host") || "localhost:3005";
  const protocol = req.headers.get("x-forwarded-proto") || "https";
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;
  const inviteUrl = `${baseUrl}/auth/onboard?invite=${encodeURIComponent(token)}`;

  return NextResponse.json({ inviteUrl, token });
}
