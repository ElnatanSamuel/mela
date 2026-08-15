import { NextResponse } from "next/server";
import { db } from "@/db";
import { dietaryTags } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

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
  if (!roleInfo) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const slug = body.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const [newTag] = await db.insert(dietaryTags).values({
    ...body,
    slug,
    hotelId: roleInfo.hotelId!,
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
