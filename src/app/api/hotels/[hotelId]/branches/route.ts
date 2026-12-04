import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, hotelUsers, dietaryTags } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { hotelId } = await params;

  // Get branches for this hotel (if it's a parent) or siblings (if it's a branch)
  const [hotel] = await db.select().from(hotels).where(eq(hotels.id, hotelId)).limit(1);
  if (!hotel) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (roleInfo.role !== "platform_admin") {
    const [userHotel] = await db
      .select({ id: hotels.id, parentId: hotels.parentId })
      .from(hotels)
      .where(eq(hotels.id, roleInfo.hotelId))
      .limit(1);
    const userGroup = userHotel?.parentId || userHotel?.id;
    const targetGroup = hotel.parentId || hotel.id;
    if (!userGroup || userGroup !== targetGroup) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const parentId = hotel.parentId || hotelId;

  const branches = await db
    .select({
      id: hotels.id,
      name: hotels.name,
      slug: hotels.slug,
      location: hotels.location,
      phone: hotels.phone,
      subscriptionStatus: hotels.subscriptionStatus,
      subscriptionExpiresAt: hotels.subscriptionExpiresAt,
      createdAt: hotels.createdAt,
    })
    .from(hotels)
    .where(eq(hotels.parentId, parentId))
    .orderBy(desc(hotels.createdAt));

  // Include the parent hotel itself as the "main" branch
  const [parentHotel] = await db
    .select({
      id: hotels.id,
      name: hotels.name,
      slug: hotels.slug,
      location: hotels.location,
      phone: hotels.phone,
      subscriptionStatus: hotels.subscriptionStatus,
      subscriptionExpiresAt: hotels.subscriptionExpiresAt,
      createdAt: hotels.createdAt,
    })
    .from(hotels)
    .where(eq(hotels.id, parentId))
    .limit(1);

  return NextResponse.json({
    parent: parentHotel,
    branches,
    total: branches.length + (parentHotel ? 1 : 0),
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || (roleInfo.role !== "owner" && roleInfo.role !== "platform_admin")) {
    return NextResponse.json({ error: "Only owners can create branches" }, { status: 403 });
  }

  const { hotelId } = await params;
  if (roleInfo.role !== "platform_admin" && hotelId !== roleInfo.hotelId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const { name, slug, location, phone } = body;

  if (!name || !slug) {
    return NextResponse.json({ error: "Name and slug are required" }, { status: 400 });
  }

  // Check slug uniqueness
  const existing = await db.select({ id: hotels.id }).from(hotels).where(eq(hotels.slug, slug)).limit(1);
  if (existing.length > 0) {
    return NextResponse.json({ error: "Slug already taken" }, { status: 409 });
  }

  // Get parent hotel's subscription info
  const [parentHotel] = await db.select().from(hotels).where(eq(hotels.id, hotelId)).limit(1);
  if (!parentHotel) return NextResponse.json({ error: "Parent hotel not found" }, { status: 404 });

  const [newBranch] = await db.insert(hotels).values({
    name,
    slug,
    location,
    phone,
    parentId: hotelId,
    subscriptionStatus: parentHotel.subscriptionStatus,
    subscriptionExpiresAt: parentHotel.subscriptionExpiresAt,
    subscriptionPlanId: parentHotel.subscriptionPlanId,
    subscriptionPlan: parentHotel.subscriptionPlan,
  }).returning();

  // Add the creating user as owner of the new branch
  await db.insert(hotelUsers).values({
    hotelId: newBranch.id,
    userId: roleInfo.userId,
    name: roleInfo.email,
    role: "owner",
  });

  // Seed default dietary tags
  const defaultTags = [
    { name: "Vegetarian", slug: "vegetarian", icon: "🌱", color: "green", isAllergen: false },
    { name: "Vegan", slug: "vegan", icon: "🍃", color: "green", isAllergen: false },
    { name: "Spicy", slug: "spicy", icon: "🌶️", color: "red", isAllergen: false },
    { name: "Gluten-Free", slug: "gluten-free", icon: "🌾", color: "amber", isAllergen: true },
    { name: "Halal", slug: "halal", icon: "🥩", color: "blue", isAllergen: false },
    { name: "Nut-Free", slug: "nut-free", icon: "🥜", color: "amber", isAllergen: true },
    { name: "Dairy-Free", slug: "dairy-free", icon: "🧈", color: "amber", isAllergen: true },
  ];

  await db.insert(dietaryTags).values(
    defaultTags.map((tag, i) => ({ ...tag, hotelId: newBranch.id, sortOrder: i }))
  );

  await logAudit({
    hotelId,
    userId: roleInfo.userId,
    action: "CREATE_BRANCH",
    entityType: "hotel",
    entityId: newBranch.id,
    newData: { name, slug, location },
  });

  return NextResponse.json(newBranch);
}
