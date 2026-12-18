import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { hashPin } from "@/lib/kitchen-auth";

const ALLOWED_SETTINGS_KEYS = new Set([
  "vatRate",
  "serviceChargeRate",
  "currency",
  "menuTemplate",
  "paymentAccounts",
  "enableTableAssignment",
  "requireWaiterAccept",
  "printerIp",
  "printerPort",
  "kitchenPin",
  "clockPin",
  "autoCloseShiftHours",
]);

// GET — Get hotel settings
export async function GET() {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo?.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [hotel] = await db
      .select({ settings: hotels.settings })
      .from(hotels)
      .where(eq(hotels.id, roleInfo.hotelId))
      .limit(1);

    const settings = (hotel?.settings as Record<string, unknown>) || {};
    const canViewPins = ["owner", "manager", "platform_admin"].includes(roleInfo.role);
    if (!canViewPins) {
      const { kitchenPin: _kp, clockPin: _cp, ...safeSettings } = settings;
      return NextResponse.json(safeSettings);
    }
    return NextResponse.json(settings);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST — Update hotel settings (merge with existing)
export async function POST(req: Request) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo?.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (roleInfo.role !== "owner" && roleInfo.role !== "manager") {
      return NextResponse.json({ error: "Only managers can update settings" }, { status: 403 });
    }

    const rawSettings = await req.json();
    const newSettings: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rawSettings || {})) {
      if (ALLOWED_SETTINGS_KEYS.has(key)) {
        newSettings[key] = value;
      }
    }

    if (newSettings.vatRate !== undefined) {
      const vat = Number(newSettings.vatRate);
      if (!Number.isFinite(vat) || vat < 0 || vat > 1) {
        return NextResponse.json({ error: "Invalid vatRate (must be between 0 and 1)" }, { status: 400 });
      }
      newSettings.vatRate = vat;
    }
    if (newSettings.serviceChargeRate !== undefined) {
      const sc = Number(newSettings.serviceChargeRate);
      if (!Number.isFinite(sc) || sc < 0 || sc > 1) {
        return NextResponse.json({ error: "Invalid serviceChargeRate (must be between 0 and 1)" }, { status: 400 });
      }
      newSettings.serviceChargeRate = sc;
    }
    if (typeof newSettings.kitchenPin === "string" && newSettings.kitchenPin.trim()) {
      const pin = newSettings.kitchenPin.trim();
      if (!/^\d{4,6}$/.test(pin)) {
        return NextResponse.json({ error: "Kitchen PIN must be 4-6 digits" }, { status: 400 });
      }
      newSettings.kitchenPin = hashPin(pin);
    } else {
      delete newSettings.kitchenPin;
    }
    if (typeof newSettings.clockPin === "string" && newSettings.clockPin.trim()) {
      const pin = newSettings.clockPin.trim();
      if (!/^\d{4,6}$/.test(pin)) {
        return NextResponse.json({ error: "Clock PIN must be 4-6 digits" }, { status: 400 });
      }
      newSettings.clockPin = hashPin(pin);
    } else {
      delete newSettings.clockPin;
    }

    // Get existing settings
    const [hotel] = await db
      .select({ settings: hotels.settings })
      .from(hotels)
      .where(eq(hotels.id, roleInfo.hotelId))
      .limit(1);

    const existing = (hotel?.settings as any) || {};
    const merged = { ...existing, ...newSettings };

    const [updated] = await db
      .update(hotels)
      .set({ settings: merged, updatedAt: new Date() })
      .where(eq(hotels.id, roleInfo.hotelId))
      .returning();

    await logAudit({
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
      action: 'UPDATE_HOTEL_SETTINGS',
      entityType: 'hotel',
      entityId: roleInfo.hotelId,
      newData: newSettings,
    });

    return NextResponse.json(updated.settings);
  } catch (error) {
    console.error("Hotel settings error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
