import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { hotelId } = await params;
    const body = await req.json();
    const isPlatformAdmin = roleInfo.role === "platform_admin";
    const isHotelManager =
      roleInfo.hotelId === hotelId && ["owner", "manager"].includes(roleInfo.role);

    if (!isPlatformAdmin && !isHotelManager) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.status !== undefined && !isPlatformAdmin) {
      return NextResponse.json({ error: "Only platform admins can change hotel status" }, { status: 403 });
    }

    const [existing] = await db
      .select()
      .from(hotels)
      .where(eq(hotels.id, hotelId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    const { currency, vatRate, serviceChargeRate, name, location, phone, logoUrl, bannerUrl, status } = body;

    const currentSettings = (existing.settings as Record<string, any>) || {};
    const parsedVat = vatRate !== undefined ? parseFloat(vatRate) : undefined;
    const parsedSc = serviceChargeRate !== undefined ? parseFloat(serviceChargeRate) : undefined;
    if (parsedVat !== undefined && (!Number.isFinite(parsedVat) || parsedVat < 0 || parsedVat > 100)) {
      return NextResponse.json({ error: "Invalid VAT rate" }, { status: 400 });
    }
    if (parsedSc !== undefined && (!Number.isFinite(parsedSc) || parsedSc < 0 || parsedSc > 100)) {
      return NextResponse.json({ error: "Invalid service charge rate" }, { status: 400 });
    }

    const settings = {
      ...currentSettings,
      ...(currency !== undefined && { currency }),
      ...(parsedVat !== undefined && { vatRate: parsedVat / 100 }),
      ...(parsedSc !== undefined && { serviceChargeRate: parsedSc / 100 }),
    };

    const updateData: Record<string, any> = {
      settings,
      updatedAt: new Date(),
    };
    if (name !== undefined) updateData.name = name;
    if (location !== undefined) updateData.location = location;
    if (phone !== undefined) updateData.phone = phone;
    if (logoUrl !== undefined) updateData.logoUrl = logoUrl;
    if (bannerUrl !== undefined) updateData.bannerUrl = bannerUrl;
    if (isPlatformAdmin && status !== undefined) {
      updateData.status = status;
      if (status === "approved" && existing.status !== "approved") {
        const [sys] = await db.select().from(systemSettings).limit(1);
        const trialDays = sys?.trialDays || 14;
        const now = new Date();
        const trialEnd = new Date(now);
        trialEnd.setDate(trialEnd.getDate() + trialDays);
        updateData.trialStartedAt = now;
        updateData.currentPeriodStart = now;
        updateData.subscriptionExpiresAt = trialEnd;
        updateData.currentPeriodEnd = trialEnd;
      }
    }

    const [updated] = await db
      .update(hotels)
      .set(updateData)
      .where(eq(hotels.id, hotelId))
      .returning();

    return NextResponse.json(updated);
  } catch (err) {
    console.error("Update hotel error:", err);
    return NextResponse.json(
      { error: "Failed to update hotel" },
      { status: 500 }
    );
  }
}
