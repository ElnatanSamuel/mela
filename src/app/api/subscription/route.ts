import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, subscriptionInvoices, subscriptionPlans, systemSettings } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [hotel] = await db
    .select({
      id: hotels.id,
      subscriptionPlan: hotels.subscriptionPlan,
      subscriptionPlanId: hotels.subscriptionPlanId,
      subscriptionExpiresAt: hotels.subscriptionExpiresAt,
      subscriptionStatus: hotels.subscriptionStatus,
      trialStartedAt: hotels.trialStartedAt,
      currentPeriodStart: hotels.currentPeriodStart,
      currentPeriodEnd: hotels.currentPeriodEnd,
    })
    .from(hotels)
    .where(eq(hotels.id, roleInfo.hotelId))
    .limit(1);

  if (!hotel) {
    return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
  }

  const invoices = await db
    .select()
    .from(subscriptionInvoices)
    .where(eq(subscriptionInvoices.hotelId, roleInfo.hotelId))
    .orderBy(desc(subscriptionInvoices.createdAt))
    .limit(12);

  const [settings] = await db.select().from(systemSettings).limit(1);

  const plans = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.isActive, true))
    .orderBy(subscriptionPlans.price);

  return NextResponse.json({
    hotel,
    invoices,
    plans,
    settings: {
      subscriptionPrice: settings?.subscriptionPrice,
      subscriptionCycle: settings?.subscriptionCycle,
      trialDays: settings?.trialDays,
    },
  });
}
