import { NextResponse } from "next/server";
import { db } from "@/db";
import { dietaryTags } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const hotelIdParam = searchParams.get("hotelId");

  const roleInfo = await getUserRole();
  const hotelId = hotelIdParam || roleInfo?.hotelId;

  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized or missing hotelId" }, { status: 401 });
  }

  const tags = await db
    .select()
    .from(dietaryTags)
    .where(eq(dietaryTags.hotelId, hotelId))
    .orderBy(dietaryTags.sortOrder);

  return NextResponse.json(tags);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Tag name is required" }, { status: 400 });
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const [newTag] = await db.insert(dietaryTags).values({
    hotelId: roleInfo.hotelId,
    name,
    slug,
    icon: typeof body.icon === "string" ? body.icon : undefined,
    color: typeof body.color === "string" ? body.color : undefined,
    isAllergen: typeof body.isAllergen === "boolean" ? body.isAllergen : false,
    sortOrder: Number.isFinite(Number(body.sortOrder)) ? Math.trunc(Number(body.sortOrder)) : 0,
  }).returning();

  await logAudit({
    hotelId: roleInfo.hotelId!,
    userId: roleInfo.userId,
    action: "CREATE_DIETARY_TAG",
    entityType: "dietary_tag",
    entityId: newTag.id,
    newData: newTag,
  });

  return NextResponse.json(newTag);
}
