import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  hotels,
  hotelUsers,
  dietaryTags,
  subscriptionPlans,
  systemSettings,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { uploadBusinessLicense, UploadValidationError } from "@/lib/storage";

const DEFAULT_DIETARY_TAGS = [
  { name: "Vegetarian", slug: "vegetarian", icon: "🌱", color: "green", isAllergen: false },
  { name: "Vegan", slug: "vegan", icon: "🍃", color: "green", isAllergen: false },
  { name: "Spicy", slug: "spicy", icon: "🌶️", color: "red", isAllergen: false },
  { name: "Gluten-Free", slug: "gluten-free", icon: "🌾", color: "amber", isAllergen: true },
  { name: "Halal", slug: "halal", icon: "🥩", color: "blue", isAllergen: false },
  { name: "Nut-Free", slug: "nut-free", icon: "🥜", color: "amber", isAllergen: true },
  { name: "Dairy-Free", slug: "dairy-free", icon: "🧈", color: "amber", isAllergen: true },
];

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `hotel-${crypto.randomBytes(3).toString("hex")}`;
}

export async function POST(req: Request) {
  let createdAuthUserId: string | null = null;

  try {
    const formData = await req.formData();
    const hotelName = String(formData.get("hotelName") || "").trim();
    const location = String(formData.get("location") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const applicantName = String(formData.get("applicantName") || "").trim();
    const applicantEmail = String(formData.get("applicantEmail") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");
    const subscriptionPlanId = String(formData.get("subscriptionPlanId") || "").trim();
    const businessLicenseNumber = String(formData.get("businessLicenseNumber") || "").trim();
    const businessLicenseFile = formData.get("businessLicenseFile") as File | null;

    if (!hotelName) {
      return NextResponse.json({ error: "Hotel name is required" }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ error: "Phone number is required" }, { status: 400 });
    }
    if (!applicantName) {
      return NextResponse.json({ error: "Your full name is required" }, { status: 400 });
    }
    if (!applicantEmail || !applicantEmail.includes("@")) {
      return NextResponse.json({ error: "Valid email address is required" }, { status: 400 });
    }
    if (!password || password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }
    if (!businessLicenseNumber) {
      return NextResponse.json({ error: "Business license number is required" }, { status: 400 });
    }
    if (!businessLicenseFile || businessLicenseFile.size === 0) {
      return NextResponse.json({ error: "Business license document is required" }, { status: 400 });
    }

    let planName = "Standard";
    let resolvedPlanId: string | null = null;

    if (subscriptionPlanId) {
      const [plan] = await db
        .select()
        .from(subscriptionPlans)
        .where(and(eq(subscriptionPlans.id, subscriptionPlanId), eq(subscriptionPlans.isActive, true)))
        .limit(1);

      if (!plan) {
        return NextResponse.json({ error: "Selected subscription plan is not available" }, { status: 400 });
      }
      planName = plan.name;
      resolvedPlanId = plan.id;
    }

    const baseSlug = slugify(hotelName);
    let finalSlug = baseSlug;
    const existingSlug = await db
      .select({ id: hotels.id })
      .from(hotels)
      .where(eq(hotels.slug, baseSlug))
      .limit(1);

    if (existingSlug.length > 0) {
      finalSlug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
    }

    const businessLicenseUrl = await uploadBusinessLicense(businessLicenseFile);

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: applicantEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: applicantName },
    });

    if (authError || !authData.user) {
      const msg = authError?.message || "Failed to create account";
      const status = msg.toLowerCase().includes("already") ? 409 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    createdAuthUserId = authData.user.id;

    const [settings] = await db.select().from(systemSettings).limit(1);
    const trialDays = settings?.trialDays || 14;
    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + trialDays);

    const [hotel] = await db
      .insert(hotels)
      .values({
        name: hotelName,
        slug: finalSlug,
        location: location || null,
        phone,
        status: "pending",
        businessLicenseNumber,
        businessLicenseUrl,
        applicantName,
        applicantEmail,
        subscriptionPlan: planName,
        subscriptionPlanId: resolvedPlanId,
        subscriptionStatus: "trialing",
        trialStartedAt: now,
        subscriptionExpiresAt: trialEnd,
        currentPeriodStart: now,
        currentPeriodEnd: trialEnd,
      })
      .returning();

    await db.insert(hotelUsers).values({
      hotelId: hotel.id,
      userId: createdAuthUserId,
      name: applicantName,
      role: "owner",
    });

    await db.insert(dietaryTags).values(
      DEFAULT_DIETARY_TAGS.map((tag, i) => ({
        ...tag,
        hotelId: hotel.id,
        sortOrder: i,
      }))
    );

    return NextResponse.json({
      success: true,
      hotel: {
        id: hotel.id,
        name: hotel.name,
        slug: hotel.slug,
        status: hotel.status,
        subscriptionPlan: hotel.subscriptionPlan,
      },
    });
  } catch (err) {
    if (createdAuthUserId) {
      await supabaseAdmin.auth.admin.deleteUser(createdAuthUserId).catch(() => {});
    }
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Hotel application error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit hotel request" },
      { status: 500 }
    );
  }
}
