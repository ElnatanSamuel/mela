import { NextResponse } from "next/server";
import { db } from "@/db";
import { customerProfiles } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession, isOperationalKioskRole } from "@/lib/kitchen-auth";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  const rawKitchen = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
  const kitchenSession = rawKitchen && isOperationalKioskRole(rawKitchen.role) ? rawKitchen : null;
  const authHotelId = roleInfo?.hotelId || kitchenSession?.hotelId;

  if (!authHotelId && roleInfo?.role !== "platform_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const hotelId = roleInfo?.role === "platform_admin"
    ? searchParams.get("hotelId") || authHotelId
    : authHotelId;
  const phone = searchParams.get("phone");

  if (!hotelId || !phone) {
    return NextResponse.json({ error: "hotelId and phone required" }, { status: 400 });
  }

  const [profile] = await db
    .select()
    .from(customerProfiles)
    .where(and(eq(customerProfiles.hotelId, hotelId), eq(customerProfiles.phone, phone)))
    .limit(1);

  if (!profile) {
    return NextResponse.json({ exists: false, profile: null });
  }

  return NextResponse.json({
    exists: true,
    profile: {
      visitCount: profile.visitCount,
      totalSpent: profile.totalSpent,
      lastVisit: profile.lastVisit,
      loyaltyPoints: profile.loyaltyPoints,
    },
  });
}
