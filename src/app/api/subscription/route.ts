import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, subscriptionInvoices, subscriptionPlans, systemSettings } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { confirmSubscriptionByTxRef } from "@/lib/subscription-chapa";

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let invoices = await db
    .select()
    .from(subscriptionInvoices)
    .where(eq(subscriptionInvoices.hotelId, roleInfo.hotelId))
    .orderBy(desc(subscriptionInvoices.createdAt))
    .limit(12);

  // Reconcile any pending Chapa invoices (e.g. if webhook didn't reach localhost or return_url lacked tx_ref)
  const pendingChapa = invoices.filter(
    (inv) => inv.status === "pending" && inv.paymentMethod === "chapa" && inv.chapaTxRef
  );
  if (pendingChapa.length > 0 && process.env.CHAPA_SECRET_KEY) {
    let anyConfirmed = false;
    for (const inv of pendingChapa.slice(0, 3)) {
      if (!inv.chapaTxRef) continue;
      try {
        const res = await confirmSubscriptionByTxRef({
          txRef: inv.chapaTxRef,
          hotelId: roleInfo.hotelId,
          userId: roleInfo.userId,
        });
        if (res.ok && !res.alreadyPaid) anyConfirmed = true;
      } catch {
        // Ignore transient Chapa verification errors on list fetch
      }
    }
    if (anyConfirmed) {
      invoices = await db
        .select()
        .from(subscriptionInvoices)
        .where(eq(subscriptionInvoices.hotelId, roleInfo.hotelId))
        .orderBy(desc(subscriptionInvoices.createdAt))
        .limit(12);
    }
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
      paymentAccounts: Array.isArray(settings?.paymentAccounts)
        ? settings.paymentAccounts
        : [],
    },
  });
}
