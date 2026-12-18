import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, subscriptionInvoices, subscriptionPlans, systemSettings } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { parsePaymentSmsOrTxn, type PaymentAccount } from "@/lib/payment-accounts";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId || !["owner", "manager"].includes(roleInfo.role)) {
    return NextResponse.json({ error: "Only owners or managers can renew subscriptions" }, { status: 403 });
  }

  const body = await req.json();
  const { planId, accountId, txInput } = body as {
    planId?: string;
    accountId?: string;
    txInput?: string;
  };

  if (!accountId || typeof accountId !== "string") {
    return NextResponse.json({ error: "Select a CBE or Telebirr account" }, { status: 400 });
  }
  if (!txInput || typeof txInput !== "string" || !txInput.trim()) {
    return NextResponse.json({ error: "Enter the transaction number or paste the SMS" }, { status: 400 });
  }

  const [hotel] = await db.select().from(hotels).where(eq(hotels.id, roleInfo.hotelId)).limit(1);
  if (!hotel) return NextResponse.json({ error: "Hotel not found" }, { status: 404 });

  const [settings] = await db.select().from(systemSettings).limit(1);
  const accounts = Array.isArray(settings?.paymentAccounts)
    ? (settings.paymentAccounts as PaymentAccount[])
    : [];
  const selectedAccount = accounts.find(
    (a) => a.id === accountId && (a.provider === "CBE" || a.provider === "Telebirr")
  );
  if (!selectedAccount) {
    return NextResponse.json({ error: "Selected payment account not found" }, { status: 400 });
  }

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
  const expectedAmount = parseFloat(String(price));

  const parsed = parsePaymentSmsOrTxn(txInput, expectedAmount);
  if (!parsed.txId) {
    return NextResponse.json(
      { error: "Could not find a valid transaction number. Paste the full SMS or enter the transaction ID." },
      { status: 400 }
    );
  }

  const [duplicate] = await db
    .select({ id: subscriptionInvoices.id })
    .from(subscriptionInvoices)
    .where(
      and(
        eq(subscriptionInvoices.paymentReference, parsed.txId),
        inArray(subscriptionInvoices.status, ["pending", "paid"])
      )
    )
    .limit(1);

  if (duplicate) {
    return NextResponse.json(
      { error: "This transaction number has already been submitted" },
      { status: 409 }
    );
  }

  const now = new Date();
  const baseStart =
    hotel.currentPeriodEnd && new Date(hotel.currentPeriodEnd) > now
      ? new Date(hotel.currentPeriodEnd)
      : now;
  const periodEnd = new Date(baseStart);
  if (cycle === "yearly") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }

  const amountNote =
    parsed.detectedAmount !== null
      ? ` · SMS amount: ${parsed.detectedAmount.toFixed(2)} ETB`
      : "";
  const description = `${planName} (${cycle}) · ${selectedAccount.provider} ${selectedAccount.accountNumber}${amountNote}`;

  const [invoice] = await db
    .insert(subscriptionInvoices)
    .values({
      hotelId: roleInfo.hotelId,
      amount: price,
      status: "pending",
      description,
      periodStart: baseStart,
      periodEnd,
      paymentMethod: selectedAccount.provider,
      paymentReference: parsed.txId,
    })
    .returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "SUBSCRIPTION_PAYMENT_SUBMITTED",
    entityType: "subscription_invoice",
    entityId: invoice.id,
    newData: {
      amount: price,
      cycle,
      provider: selectedAccount.provider,
      txId: parsed.txId,
      detectedAmount: parsed.detectedAmount,
    },
  });

  return NextResponse.json({
    invoice,
    txId: parsed.txId,
    detectedAmount: parsed.detectedAmount,
    pendingApproval: true,
  });
}
