import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, hotelUsers } from "@/db/schema";
import { eq, and, or, notInArray } from "drizzle-orm";
import { getKitchenSession, signKitchenSession, hashPin } from "@/lib/kitchen-auth";
import {
  getClientIp,
  checkPinRateLimit,
  recordPinFailure,
  clearPinFailures,
} from "@/lib/rate-limit";
import {
  resolveHotelByToken,
  getAssignmentContext,
  getWaiterOrders,
  getWaiterServiceRequests,
  verifyActiveHotelStaff,
} from "@/lib/waiter-data";



async function resolveHotel(hotelId?: string, token?: string) {
  if (token) {
    return resolveHotelByToken(token);
  }
  if (hotelId) {
    const [hotel] = await db
      .select({ id: hotels.id, name: hotels.name, settings: hotels.settings })
      .from(hotels)
      .where(eq(hotels.id, hotelId))
      .limit(1);
    return hotel || null;
  }
  return null;
}

export async function GET(req: Request) {
  try {
    const session = await getKitchenSession(req);
    if (!session?.hotelId || !session.userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token") || undefined;
    const [hotel, isActiveStaff] = await Promise.all([
      resolveHotel(session.hotelId, token),
      verifyActiveHotelStaff(session.hotelId, session.userId),
    ]);
    if (!hotel || hotel.id !== session.hotelId || !isActiveStaff) {
      return NextResponse.json({ error: "Hotel mismatch" }, { status: 401 });
    }

    const { assignmentEnabled, assignedTableIds } = await getAssignmentContext(
      hotel.id,
      hotel.settings,
      session.role || "waiter",
      session.userId
    );

    return NextResponse.json({
      userId: session.userId,
      name: session.staffName || "Waiter",
      role: session.role || "waiter",
      hotelId: hotel.id,
      hotelName: hotel.name,
      assignmentEnabled,
      assignedTableIds,
    });
  } catch (error) {
    console.error("Staff session GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set("kitchen-session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function POST(req: Request) {
  try {
    const { hotelId: bodyHotelId, token, pin, userId, includeBoard } = await req.json();

    if ((!bodyHotelId && !token) || !pin) {
      return NextResponse.json({ error: "hotelId or token, and pin required" }, { status: 400 });
    }

    const hotel = await resolveHotel(bodyHotelId, token);
    if (!hotel) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    const ip = getClientIp(req);
    const rateKey = `staff-pin:${ip}:${hotel.id}`;
    if (!checkPinRateLimit(rateKey)) {
      return NextResponse.json({ error: "Too many failed PIN attempts. Try again later." }, { status: 429 });
    }

    const pinStr = pin.toString().trim();
    if (pinStr.length < 4 || pinStr.length > 6) {
      return NextResponse.json({ error: "PIN must be 4-6 digits" }, { status: 400 });
    }

    const conditions = [
      eq(hotelUsers.hotelId, hotel.id),
      or(eq(hotelUsers.pin, hashPin(pinStr)), eq(hotelUsers.pin, pinStr))!,
      notInArray(hotelUsers.role, ["owner", "manager", "platform_admin"]),
    ];
    if (userId) {
      conditions.push(eq(hotelUsers.userId, userId));
    }

    const [staff] = await db
      .select({ userId: hotelUsers.userId, name: hotelUsers.name, role: hotelUsers.role })
      .from(hotelUsers)
      .where(and(...conditions))
      .limit(1);

    if (!staff) {
      recordPinFailure(rateKey);
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    clearPinFailures(rateKey);

    const [sessionToken, assignmentCtx] = await Promise.all([
      signKitchenSession({
        hotelId: hotel.id,
        hotelName: hotel.name,
        staffName: staff.name || "Waiter",
        role: staff.role,
        userId: staff.userId,
      }),
      getAssignmentContext(hotel.id, hotel.settings, staff.role, staff.userId),
    ]);

    const { assignmentEnabled, assignedTableIds } = assignmentCtx;
    const scopedTableIds =
      assignmentEnabled && staff.role === "waiter" ? assignedTableIds : null;

    const boardData = includeBoard
      ? await Promise.all([
          getWaiterOrders({ hotelId: hotel.id, tableIds: scopedTableIds, todayOnly: true }),
          getWaiterServiceRequests({ hotelId: hotel.id, tableIds: scopedTableIds }),
        ])
      : null;

    const response = NextResponse.json({
      userId: staff.userId,
      name: staff.name || "Waiter",
      role: staff.role,
      hotelId: hotel.id,
      hotelName: hotel.name,
      assignmentEnabled,
      assignedTableIds,
      ...(boardData ? { orders: boardData[0], requests: boardData[1] } : {}),
    });

    response.cookies.set("kitchen-session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error("Staff PIN verify error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
