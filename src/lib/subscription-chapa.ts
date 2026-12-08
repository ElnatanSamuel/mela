import { db } from "@/db";
import { hotels, subscriptionInvoices } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { isChapaAmountValid } from "@/lib/order-pricing";

export async function confirmSubscriptionByTxRef(params: {
  txRef: string;
  hotelId?: string;
  userId?: string | null;
}): Promise<{ ok: boolean; alreadyPaid?: boolean; error?: string; status?: number }> {
  const { txRef, hotelId, userId = null } = params;
  const secretKey = process.env.CHAPA_SECRET_KEY;
  if (!secretKey) {
    return { ok: false, error: "Chapa not configured", status: 500 };
  }

  const verifyRes = await fetch(
    `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`,
    { headers: { Authorization: `Bearer ${secretKey}` } }
  );
  const verifyData = await verifyRes.json();

  if (verifyData.status !== "success" || verifyData.data?.status !== "success") {
    return { ok: false, error: "Payment not verified", status: 400 };
  }

  const whereClause = hotelId
    ? and(eq(subscriptionInvoices.chapaTxRef, txRef), eq(subscriptionInvoices.hotelId, hotelId))
    : eq(subscriptionInvoices.chapaTxRef, txRef);

  const [invoice] = await db.select().from(subscriptionInvoices).where(whereClause).limit(1);
  if (!invoice) {
    return { ok: false, error: "Invoice not found", status: 404 };
  }

  if (
    !isChapaAmountValid(
      Number(verifyData.data?.amount),
      Number(invoice.amount),
      verifyData.data?.currency
    )
  ) {
    return { ok: false, error: "Paid amount mismatch", status: 400 };
  }

  if (invoice.status === "paid") {
    return { ok: true, alreadyPaid: true };
  }

  const didConfirm = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(subscriptionInvoices)
      .set({
        status: "paid",
        paidAt: new Date(),
        paymentReference: verifyData.data?.ref_id || txRef,
      })
      .where(and(eq(subscriptionInvoices.id, invoice.id), ne(subscriptionInvoices.status, "paid")))
      .returning({ id: subscriptionInvoices.id });

    if (!updated) return false;

    await tx
      .update(hotels)
      .set({
        subscriptionStatus: "active",
        subscriptionExpiresAt: invoice.periodEnd,
        currentPeriodStart: invoice.periodStart,
        currentPeriodEnd: invoice.periodEnd,
        updatedAt: new Date(),
      })
      .where(eq(hotels.id, invoice.hotelId));

    return true;
  });

  if (!didConfirm) {
    return { ok: true, alreadyPaid: true };
  }

  await logAudit({
    hotelId: invoice.hotelId,
    userId,
    action: "SUBSCRIPTION_PAYMENT_CONFIRMED",
    entityType: "subscription_invoice",
    entityId: invoice.id,
    newData: { amount: invoice.amount, periodEnd: invoice.periodEnd, txRef },
  });

  return { ok: true };
}
