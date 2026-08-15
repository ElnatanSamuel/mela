import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, subscriptionInvoices, systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

const CHAPA_API = "https://api.chapa.co/v1/transaction/initialize";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId || !["owner", "manager"].includes(roleInfo.role)) {
    return NextResponse.json({ error: "Only owners or managers can renew subscriptions" }, { status: 403 });
  }

  const body = await req.json();
  const { paymentMethod } = body;

  const [hotel] = await db.select().from(hotels).where(eq(hotels.id, roleInfo.hotelId)).limit(1);
  if (!hotel) return NextResponse.json({ error: "Hotel not found" }, { status: 404 });

  const [settings] = await db.select().from(systemSettings).limit(1);
  const price = settings?.subscriptionPrice || "499.00";
  const cycle = settings?.subscriptionCycle || "monthly";

  const now = new Date();
  const periodEnd = new Date(now);
  if (cycle === "yearly") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }

  // Cash: create invoice and activate immediately
  if (paymentMethod === "cash") {
    const [invoice] = await db.insert(subscriptionInvoices).values({
      hotelId: roleInfo.hotelId,
      amount: price,
      status: "paid",
      description: `${hotel.subscriptionPlan} — ${cycle} renewal`,
      periodStart: hotel.currentPeriodEnd || now,
      periodEnd,
      paymentMethod: "cash",
      paidAt: now,
    }).returning();

    await db.update(hotels).set({
      subscriptionStatus: "active",
      subscriptionExpiresAt: periodEnd,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      updatedAt: now,
    }).where(eq(hotels.id, roleInfo.hotelId));

    await logAudit({
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
      action: "SUBSCRIPTION_RENEWED_CASH",
      entityType: "subscription_invoice",
      entityId: invoice.id,
      newData: { amount: price, cycle, periodEnd },
    });

    return NextResponse.json({ invoice, checkoutUrl: null });
  }

  // Chapa: initiate checkout FIRST, only create invoice after success
  const secretKey = process.env.CHAPA_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ error: "Chapa not configured" }, { status: 500 });
  }

  const txRef = `mela-sub-${roleInfo.hotelId}-${Date.now()}`;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3005";
  const callbackUrl = `${baseUrl}/api/pay/chapa/subscription-callback`;
  const returnUrl = `${baseUrl}/dashboard/subscription?paid=true`;

  const payload = {
    amount: price.toString(),
    currency: "ETB",
    email: roleInfo.email || "owner@mela.et",
    first_name: roleInfo.email?.split("@")[0] || "Hotel Owner",
    last_name: "",
    tx_ref: txRef,
    callback_url: callbackUrl,
    return_url: returnUrl,
    "customization[title]": `${hotel.name} Subscription`,
    "customization[description]": `${cycle} renewal — ${price} ETB`,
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
    return NextResponse.json({ error: data.message || "Payment initialization failed", details: data }, { status: 400 });
  }

  // Chapa succeeded — now create the invoice
  const [invoice] = await db.insert(subscriptionInvoices).values({
    hotelId: roleInfo.hotelId,
    amount: price,
    status: "pending",
    description: `${hotel.subscriptionPlan} — ${cycle} renewal`,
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
