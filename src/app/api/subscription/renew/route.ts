import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, subscriptionInvoices, subscriptionPlans, systemSettings } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

const CHAPA_API = "https://api.chapa.co/v1/transaction/initialize";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId || !["owner", "manager"].includes(roleInfo.role)) {
    return NextResponse.json({ error: "Only owners or managers can renew subscriptions" }, { status: 403 });
  }

  const body = await req.json();
  const { paymentMethod, planId } = body;

  const [hotel] = await db.select().from(hotels).where(eq(hotels.id, roleInfo.hotelId)).limit(1);
  if (!hotel) return NextResponse.json({ error: "Hotel not found" }, { status: 404 });

  const [settings] = await db.select().from(systemSettings).limit(1);
  const targetPlanId = planId || hotel.subscriptionPlanId;
  const [selectedPlan] = targetPlanId
    ? await db
        .select()
        .from(subscriptionPlans)
        .where(and(eq(subscriptionPlans.id, targetPlanId), eq(subscriptionPlans.isActive, true)))
        .limit(1)
    : [];

  const price = selectedPlan?.price || settings?.subscriptionPrice || "499.00";
  const cycle = selectedPlan?.billingCycle || settings?.subscriptionCycle || "monthly";
  const planName = selectedPlan?.name || hotel.subscriptionPlan;

  const now = new Date();
  const periodEnd = new Date(now);
  if (cycle === "yearly") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }

  // Cash: create a pending invoice for platform_admin approval (never self-activate)
  if (paymentMethod === "cash") {
    const [invoice] = await db.insert(subscriptionInvoices).values({
      hotelId: roleInfo.hotelId,
      amount: price,
      status: "pending",
      description: `${planName} — ${cycle} cash renewal (pending admin approval)`,
      periodStart: hotel.currentPeriodEnd || now,
      periodEnd,
      paymentMethod: "cash",
    }).returning();

    await logAudit({
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
      action: "SUBSCRIPTION_CASH_REQUESTED",
      entityType: "subscription_invoice",
      entityId: invoice.id,
      newData: { amount: price, cycle, periodEnd },
    });

    return NextResponse.json({ invoice, checkoutUrl: null, pendingApproval: true });
  }

  // Chapa: initiate checkout FIRST, only create invoice after success
  const secretKey = process.env.CHAPA_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ error: "Chapa not configured" }, { status: 500 });
  }

  const amount = parseFloat(String(price));
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid subscription amount" }, { status: 400 });
  }

  const txRef = `mela-sub-${roleInfo.hotelId.slice(0, 8)}-${Date.now()}`;
  const host = req.headers.get("host") || "localhost:3005";
  const protocol = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;
  const callbackUrl = `${baseUrl}/api/pay/chapa/subscription-callback`;
  const returnUrl = `${baseUrl}/dashboard/subscription?paid=true&tx_ref=${encodeURIComponent(txRef)}`;

  const payload = {
    amount: amount.toString(),
    currency: "ETB",
    email: roleInfo.email || "owner@mela.et",
    first_name: roleInfo.email?.split("@")[0] || "Hotel",
    last_name: "Owner",
    tx_ref: txRef,
    callback_url: callbackUrl,
    return_url: returnUrl,
    "customization[title]": (hotel.name || "Mela Plan").slice(0, 16),
    "customization[description]": `${cycle} subscription renewal`,
  };

  const res = await fetch(CHAPA_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (data.status !== "success" || !data.data?.checkout_url) {
    console.error("Chapa subscription init failed:", JSON.stringify(data, null, 2));
    const errMsg = typeof data.message === "string"
      ? data.message
      : data.message?.tx_ref?.[0] || data.message?.amount?.[0] || "Payment initialization failed";
    return NextResponse.json({ error: errMsg }, { status: 400 });
  }

  // Chapa succeeded — now create the invoice
  const [invoice] = await db.insert(subscriptionInvoices).values({
    hotelId: roleInfo.hotelId,
    amount: price,
    status: "pending",
    description: `${planName} — ${cycle} renewal`,
    periodStart: hotel.currentPeriodEnd || now,
    periodEnd,
    paymentMethod: "chapa",
    chapaTxRef: txRef,
  }).returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "SUBSCRIPTION_RENEWED_CHAPA",
    entityType: "subscription_invoice",
    entityId: invoice.id,
    newData: { amount: price, cycle, txRef, periodEnd },
  });

  return NextResponse.json({
    invoice,
    checkoutUrl: data.data.checkout_url,
    txRef,
  });
}
