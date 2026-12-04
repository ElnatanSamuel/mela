import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { verifyInviteToken } from "@/lib/kitchen-auth";

export async function POST(req: Request) {
  try {
    const settings = await db.select().from(systemSettings).limit(1);
    if (settings.length > 0 && !settings[0].allowSelfOnboarding) {
      return NextResponse.json({ error: "Self-onboarding is currently disabled" }, { status: 403 });
    }

    const { email, password, fullName, invite } = await req.json();

    if (!invite || typeof invite !== "string") {
      return NextResponse.json({ error: "A valid invite link is required to register" }, { status: 403 });
    }

    const verified = await verifyInviteToken(invite);
    if (!verified || !email || verified.email !== email.trim().toLowerCase()) {
      return NextResponse.json({ error: "Invalid or expired invite link for this email" }, { status: 403 });
    }

    if (!email || !password || !fullName) {
      return NextResponse.json({ error: "Email, password, and full name are required" }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (error) throw new Error(error.message);
    if (!data.user) throw new Error("Failed to create account");

    return NextResponse.json({ userId: data.user.id });
  } catch (err: any) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
