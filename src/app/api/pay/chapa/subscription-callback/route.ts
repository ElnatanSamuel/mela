import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels, subscriptionInvoices } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { isChapaAmountValid } from "@/lib/order-pricing";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const trxRef = searchParams.get("trx_ref");

    if (!trxRef) {
      return new NextResponse("Missing trx_ref", { status: 400 });
    }

    const secretKey = process.env.CHAPA_SECRET_KEY;
    if (!secretKey) {
      return new NextResponse("Chapa not configured", { status: 500 });
    }

    // Verify with Chapa API
    const verifyRes = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(trxRef)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const verifyData = await verifyRes.json();

    if (verifyData.status !== "success" || verifyData.data?.status !== "success") {
      return new NextResponse("Payment not verified", { status: 400 });
    }

    // Find invoice by chapaTxRef
    const [invoice] = await db.select().from(subscriptionInvoices).where(eq(subscriptionInvoices.chapaTxRef, trxRef)).limit(1);
    if (!invoice) {
      return new NextResponse("Invoice not found", { status: 404 });
    }

    if (!isChapaAmountValid(Number(verifyData.data?.amount), Number(invoice.amount), verifyData.data?.currency)) {
      return new NextResponse("Paid amount mismatch", { status: 400 });
    }

    // Skip if already paid
    if (invoice.status === "paid") {
      return new NextResponse("Already processed", { status: 200 });
    }

    await db.transaction(async (tx) => {
      await tx.update(subscriptionInvoices)
        .set({
          status: "paid",
          paidAt: new Date(),
          paymentReference: verifyData.data?.ref_id || trxRef,
        })
        .where(eq(subscriptionInvoices.id, invoice.id));

      await tx.update(hotels)
        .set({
          subscriptionStatus: "active",
          subscriptionExpiresAt: invoice.periodEnd,
          currentPeriodStart: invoice.periodStart,
          currentPeriodEnd: invoice.periodEnd,
          updatedAt: new Date(),
        })
        .where(eq(hotels.id, invoice.hotelId));
    });

    await logAudit({
      hotelId: invoice.hotelId,
      userId: null,
      action: "SUBSCRIPTION_PAYMENT_CONFIRMED",
      entityType: "subscription_invoice",
      entityId: invoice.id,
      newData: { amount: invoice.amount, periodEnd: invoice.periodEnd },
    });

    return new NextResponse("OK", { status: 200 });
  } catch (err) {
    console.error("Subscription callback error:", err);
    return new NextResponse("Internal error", { status: 500 });
  }
}
