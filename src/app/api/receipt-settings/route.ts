import { NextResponse } from "next/server";
import { db } from "@/db";
import { receiptSettings, hotels } from "@/db/schema";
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings] = await db
    .select()
    .from(receiptSettings)
    .where(eq(receiptSettings.hotelId, hotelId));

  const [hotel] = await db
    .select({ name: hotels.name, logoUrl: hotels.logoUrl, location: hotels.location, phone: hotels.phone })
    .from(hotels)
    .where(eq(hotels.id, hotelId));

  return NextResponse.json({
    ...(settings || {
      headerText: "Thank you!",
      footerText: "Visit again!",
      showLogo: true,
      showVat: true,
      showServiceCharge: true,
      showItemStatus: false,
    }),
    hotel: hotel || null,
  });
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
  const allowedFields: Record<string, unknown> = {};
  if (typeof body.headerText === "string") allowedFields.headerText = body.headerText;
  if (typeof body.footerText === "string") allowedFields.footerText = body.footerText;
  if (typeof body.showLogo === "boolean") allowedFields.showLogo = body.showLogo;
  if (typeof body.showVat === "boolean") allowedFields.showVat = body.showVat;
  if (typeof body.showServiceCharge === "boolean") allowedFields.showServiceCharge = body.showServiceCharge;
  if (typeof body.showItemStatus === "boolean") allowedFields.showItemStatus = body.showItemStatus;

  const [existing] = await db
    .select()
    .from(receiptSettings)
    .where(eq(receiptSettings.hotelId, roleInfo.hotelId));

  let result;
  if (existing) {
    [result] = await db
      .update(receiptSettings)
      .set({ ...allowedFields, updatedAt: new Date() })
      .where(eq(receiptSettings.hotelId, roleInfo.hotelId))
      .returning();
  } else {
    [result] = await db
      .insert(receiptSettings)
      .values({ ...allowedFields, hotelId: roleInfo.hotelId })
      .returning();
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'UPDATE_RECEIPT_SETTINGS',
    entityType: 'receipt_settings',
    entityId: result.id,
    newData: result,
  });

  return NextResponse.json(result);
}
