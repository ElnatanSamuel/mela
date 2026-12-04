import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, hotelUsers, dietaryTags, systemSettings } from "@/db/schema";
import { desc, eq, isNull } from "drizzle-orm";
import { getSession, getUserRole } from "@/lib/auth-utils";

const DEFAULT_DIETARY_TAGS = [
  {
    name: "Vegetarian",
    slug: "vegetarian",
    icon: "🌱",
    color: "green",
    isAllergen: false,
  },
  {
    name: "Vegan",
    slug: "vegan",
    icon: "🍃",
    color: "green",
    isAllergen: false,
  },
  { name: "Spicy", slug: "spicy", icon: "🌶️", color: "red", isAllergen: false },
  {
    name: "Gluten-Free",
    slug: "gluten-free",
    icon: "🌾",
    color: "amber",
    isAllergen: true,
  },
  {
    name: "Halal",
    slug: "halal",
    icon: "🥩",
    color: "blue",
    isAllergen: false,
  },
  {
    name: "Nut-Free",
    slug: "nut-free",
    icon: "🥜",
    color: "amber",
    isAllergen: true,
  },
  {
    name: "Dairy-Free",
    slug: "dairy-free",
    icon: "🧈",
    color: "amber",
    isAllergen: true,
  },
];

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const allHotels = await db
    .select()
    .from(hotels)
    .where(isNull(hotels.parentId))
    .orderBy(desc(hotels.createdAt));
  return NextResponse.json(allHotels);
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    const authUser = session?.data?.user;
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, slug, location, phone, fullName, logoUrl } =
      await req.json();

    if (!name || !slug) {
      return NextResponse.json(
        { error: "Name and slug are required" },
        { status: 400 },
      );
    }

    const userId = authUser.id;

    const existingMembership = await db
      .select({ id: hotelUsers.id })
      .from(hotelUsers)
      .where(eq(hotelUsers.userId, userId))
      .limit(1);
    if (existingMembership.length > 0) {
      return NextResponse.json(
        { error: "Account is already linked to a hotel" },
        { status: 409 },
      );
    }

    const existing = await db
      .select({ id: hotels.id })
      .from(hotels)
      .where(eq(hotels.slug, slug))
      .limit(1);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "A hotel with this slug already exists" },
        { status: 409 },
      );
    }

    const [settings] = await db.select().from(systemSettings).limit(1);
    const trialDays = settings?.trialDays || 14;
    const trialStart = new Date();
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + trialDays);

    const [hotel] = await db
      .insert(hotels)
      .values({
        name,
        slug,
        location,
        phone,
        logoUrl,
        subscriptionStatus: "trialing",
        trialStartedAt: trialStart,
        subscriptionExpiresAt: trialEnd,
        currentPeriodStart: trialStart,
        currentPeriodEnd: trialEnd,
      })
      .returning();

    await db.insert(hotelUsers).values({
      hotelId: hotel.id,
      userId,
      name: fullName || null,
      role: "owner",
    });

    await db.insert(dietaryTags).values(
      DEFAULT_DIETARY_TAGS.map((tag, i) => ({
        ...tag,
        hotelId: hotel.id,
        sortOrder: i,
      })),
    );

    return NextResponse.json(hotel);
  } catch (err: any) {
    if (err.message?.includes("duplicate key")) {
      return NextResponse.json(
        { error: "A hotel with this slug already exists" },
        { status: 409 },
      );
    }
    console.error("Create hotel error:", err);
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 },
    );
  }
}
