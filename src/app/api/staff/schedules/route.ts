import { NextResponse } from "next/server";
import { db } from "@/db";
import { staffSchedules, hotelUsers } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  const kitchenSession = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
  const hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;
  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const schedules = await db
    .select()
    .from(staffSchedules)
    .where(eq(staffSchedules.hotelId, hotelId))
    .orderBy(staffSchedules.dayOfWeek, staffSchedules.startTime);

  return NextResponse.json(schedules);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId, dayOfWeek, startTime, endTime } = await req.json();

  if (!userId || dayOfWeek === undefined || !startTime || !endTime) {
    return NextResponse.json(
      { error: "userId, dayOfWeek, startTime, and endTime are required" },
      { status: 400 },
    );
  }

  const [staffMember] = await db
    .select({ id: hotelUsers.id })
    .from(hotelUsers)
    .where(and(eq(hotelUsers.hotelId, roleInfo.hotelId), eq(hotelUsers.userId, userId)))
    .limit(1);

  if (!staffMember) {
    return NextResponse.json({ error: "Staff member not found in hotel" }, { status: 404 });
  }

  const existing = await db
    .select()
    .from(staffSchedules)
    .where(
      and(
        eq(staffSchedules.hotelId, roleInfo.hotelId),
        eq(staffSchedules.userId, userId),
        eq(staffSchedules.dayOfWeek, dayOfWeek),
      ),
    )
    .limit(1);

  if (existing[0]) {
    const [updated] = await db
      .update(staffSchedules)
      .set({ startTime, endTime })
      .where(eq(staffSchedules.id, existing[0].id))
      .returning();

    return NextResponse.json(updated);
  }

  const [created] = await db
    .insert(staffSchedules)
    .values({
      hotelId: roleInfo.hotelId,
      userId,
      dayOfWeek,
      startTime,
      endTime,
    })
    .returning();

  return NextResponse.json(created, { status: 201 });
}

export async function DELETE(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "id query parameter is required" }, { status: 400 });
  }

  const [deleted] = await db
    .delete(staffSchedules)
    .where(
      and(
        eq(staffSchedules.id, id),
        eq(staffSchedules.hotelId, roleInfo.hotelId),
      ),
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(deleted);
}
