import { NextResponse } from "next/server";
import { db } from "@/db";
import { staffAttendance, hotelUsers, shifts, hotels } from "@/db/schema";
import { eq, and, isNull, ilike } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { autoCloseExpiredShifts } from "@/lib/shift-auto-close";
import {
  getClientIp,
  checkPinRateLimit,
  recordPinFailure,
  clearPinFailures,
} from "@/lib/rate-limit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST — Clock in/out by name (standalone or authenticated)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, identifier, hotelId: bodyHotelId, pin } = body;

    const roleInfo = await getUserRole().catch(() => null);
    const kitchenSession = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
    let hotelId: string | undefined =
      roleInfo?.role === "platform_admin" && bodyHotelId
        ? bodyHotelId
        : roleInfo?.hotelId || kitchenSession?.hotelId;

    if (!hotelId && typeof bodyHotelId === "string" && UUID_RE.test(bodyHotelId)) {
      const [approvedHotel] = await db
        .select({ id: hotels.id })
        .from(hotels)
        .where(and(eq(hotels.id, bodyHotelId), eq(hotels.status, "approved")))
        .limit(1);
      hotelId = approvedHotel?.id;
    }

    if (!hotelId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await autoCloseExpiredShifts(hotelId);

    if (!identifier || typeof identifier !== "string") {
      return NextResponse.json({ error: "Name required" }, { status: 400 });
    }

    if (!["in", "out"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const searchTerm = identifier.trim();

    // Try to find staff by name in hotel_users (text column, safe to ilike)
    const staffByName = await db
      .select()
      .from(hotelUsers)
      .where(
        and(
          eq(hotelUsers.hotelId, hotelId),
          ilike(hotelUsers.name, `%${searchTerm}%`)
        )
      )
      .limit(5);

    // Also try exact UUID match for users who type their userId
    let found = staffByName[0];
    if (!found && UUID_RE.test(searchTerm)) {
      const byUuid = await db
        .select()
        .from(hotelUsers)
        .where(
          and(
            eq(hotelUsers.hotelId, hotelId),
            eq(hotelUsers.userId, searchTerm)
          )
        )
        .limit(1);
      found = byUuid[0];
    }

    if (!found) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    if (staffByName.length > 1) {
      return NextResponse.json({ error: "Multiple matches. Be more specific." }, { status: 400 });
    }

    // If the staff member has a personal PIN set, require & verify it
    if (found.pin) {
      const rateKey = `clock-pin:${getClientIp(req)}:${hotelId}:${found.userId}`;
      if (!checkPinRateLimit(rateKey)) {
        return NextResponse.json(
          { error: "Too many failed PIN attempts. Try again later." },
          { status: 429 }
        );
      }
      if (!pin || typeof pin !== "string" || !pin.trim()) {
        return NextResponse.json({ error: "Personal PIN required" }, { status: 401 });
      }
      if (found.pin !== pin.trim()) {
        recordPinFailure(rateKey);
        return NextResponse.json({ error: "Invalid personal PIN" }, { status: 401 });
      }
      clearPinFailures(rateKey);
    }

    if (action === "in") {
      const [existing] = await db
        .select()
        .from(staffAttendance)
        .where(
          and(
            eq(staffAttendance.userId, found.userId),
            eq(staffAttendance.hotelId, hotelId),
            isNull(staffAttendance.clockOut),
          )
        )
        .limit(1);

      if (existing) {
        return NextResponse.json({ error: "Already clocked in" }, { status: 400 });
      }

      const [activeShift] = await db
        .select()
        .from(shifts)
        .where(and(eq(shifts.hotelId, hotelId), isNull(shifts.closedAt)))
        .limit(1);

      const [record] = await db
        .insert(staffAttendance)
        .values({
          hotelId,
          userId: found.userId,
          name: found.name || searchTerm,
          clockIn: new Date(),
          shiftId: activeShift?.id || null,
        })
        .returning();

      return NextResponse.json({
        ...(roleInfo?.hotelId ? record : { id: record.id, clockIn: record.clockIn }),
        role: found.role,
        name: found.name || searchTerm,
      });
    }

    if (action === "out") {
      const [openRecord] = await db
        .select()
        .from(staffAttendance)
        .where(
          and(
            eq(staffAttendance.userId, found.userId),
            eq(staffAttendance.hotelId, hotelId),
            isNull(staffAttendance.clockOut),
          )
        )
        .orderBy(staffAttendance.createdAt)
        .limit(1);

      if (!openRecord) {
        return NextResponse.json({ error: "No open clock-in found" }, { status: 400 });
      }

      const [updated] = await db
        .update(staffAttendance)
        .set({ clockOut: new Date() })
        .where(eq(staffAttendance.id, openRecord.id))
        .returning();

      return NextResponse.json({
        ...(roleInfo?.hotelId ? updated : { id: updated.id, clockOut: updated.clockOut }),
        role: found.role,
        name: found.name || searchTerm,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Clock by name error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// GET — List staff for a hotel (standalone or authenticated)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q");
    const hotelIdParam = searchParams.get("hotelId");

    const roleInfo = await getUserRole().catch(() => null);
    const kitchenSession = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
    const hotelId: string | undefined = roleInfo?.role === "platform_admin" && hotelIdParam
      ? hotelIdParam
      : roleInfo?.hotelId || kitchenSession?.hotelId;

    if (!hotelId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await autoCloseExpiredShifts(hotelId);

    const staff = await db
      .select({
        id: hotelUsers.id,
        userId: hotelUsers.userId,
        name: hotelUsers.name,
        role: hotelUsers.role,
        pin: hotelUsers.pin,
        payType: hotelUsers.payType,
        payRate: hotelUsers.payRate,
      })
      .from(hotelUsers)
      .where(eq(hotelUsers.hotelId, hotelId));

    const openAttendance = await db
      .select({
        userId: staffAttendance.userId,
        clockIn: staffAttendance.clockIn,
      })
      .from(staffAttendance)
      .where(and(eq(staffAttendance.hotelId, hotelId), isNull(staffAttendance.clockOut)));

    const activeMap = new Map(openAttendance.map((a) => [a.userId, a.clockIn]));

    let filtered = staff;
    if (query) {
      filtered = staff.filter((s) => {
        const search = query.toLowerCase();
        return (
          (s.name && s.name.toLowerCase().includes(search)) ||
          s.role.toLowerCase().includes(search)
        );
      });
    }

    const mapped = filtered.map((s) => {
      const clockInAt = activeMap.get(s.userId) || null;
      const base = {
        id: s.id,
        name: s.name,
        role: s.role,
        isClockedIn: !!clockInAt,
        clockInTime: clockInAt,
        hasPin: !!s.pin,
      };
      // Only expose userId and pay details to authenticated hotel/platform staff (never expose PIN)
      if (roleInfo?.hotelId || roleInfo?.role === "platform_admin") {
        return {
          ...base,
          userId: s.userId,
          payType: s.payType,
          payRate: s.payRate,
        };
      }
      return base;
    });

    return NextResponse.json(mapped);
  } catch (error) {
    console.error("Staff list error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
