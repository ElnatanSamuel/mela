import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/db";
import { hotels, hotelUsers } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";

const COOKIE_NAME = "mela-branch";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { branchId } = body;

  if (!branchId) {
    return NextResponse.json({ error: "branchId required" }, { status: 400 });
  }

  // Verify the branch exists and user has access
  const [branch] = await db.select().from(hotels).where(eq(hotels.id, branchId)).limit(1);
  if (!branch) {
    return NextResponse.json({ error: "Branch not found" }, { status: 404 });
  }

  // Check user is part of this branch
  const [membership] = await db
    .select()
    .from(hotelUsers)
    .where(and(eq(hotelUsers.userId, roleInfo.userId), eq(hotelUsers.hotelId, branchId)))
    .limit(1);

  if (!membership) {
    // Auto-add user as owner of the branch
    const parentHotelId = branch.parentId || branch.id;
    const [parentMembership] = await db
      .select()
      .from(hotelUsers)
      .where(and(eq(hotelUsers.userId, roleInfo.userId), eq(hotelUsers.hotelId, parentHotelId)))
      .limit(1);

    if (!parentMembership || !["owner", "manager"].includes(parentMembership.role)) {
      return NextResponse.json({ error: "No access to this branch" }, { status: 403 });
    }

    await db.insert(hotelUsers).values({
      hotelId: branchId,
      userId: roleInfo.userId,
      name: roleInfo.email,
      role: parentMembership.role,
    });
  }

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, branchId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    sameSite: "lax",
  });

  return NextResponse.json({ ok: true, branchId, branchName: branch.name });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);

  return NextResponse.json({ ok: true });
}
