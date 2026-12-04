import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, transactions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { isChapaAmountValid, isTxRefForOrder } from "@/lib/order-pricing";

export async function POST(req: Request) {
  try {
    const { orderId, txRef } = await req.json();

    if (!orderId || !txRef) {
      return NextResponse.json({ error: "orderId and txRef required" }, { status: 400 });
    }

    // Verify with Chapa
    const secretKey = process.env.CHAPA_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json({ error: "Chapa not configured" }, { status: 500 });
    }

    console.log("[Chapa Confirm] Verifying txRef:", txRef, "for orderId:", orderId);
    const verifyRes = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const verifyData = await verifyRes.json();
    console.log("[Chapa Confirm] Verify response for", txRef, ":", JSON.stringify(verifyData, null, 2));

    if (verifyData.status !== "success" || verifyData.data?.status !== "success") {
      console.error("[Chapa Confirm] Verification failed for txRef:", txRef, "response:", JSON.stringify(verifyData, null, 2));
      return NextResponse.json({ error: "Payment not verified" }, { status: 400 });
    }

    // Get the order to find hotelId and expected amount
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!isTxRefForOrder(txRef, orderId)) {
      return NextResponse.json({ error: "Transaction reference does not match order" }, { status: 400 });
    }

    if (!isChapaAmountValid(Number(verifyData.data?.amount), Number(order.totalAmount), verifyData.data?.currency)) {
      return NextResponse.json({ error: "Paid amount does not match order total" }, { status: 400 });
    }

    // Skip if already paid
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ success: true, message: "Already confirmed" });
    }

    // Check if transaction already exists before updating order (prevents replay)
    const providerRef = verifyData.data?.ref_id || txRef;
    const [existingTx] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.providerReference, providerRef))
      .limit(1);

    if (existingTx) {
      if (existingTx.orderId === orderId) {
        return NextResponse.json({ success: true, message: "Already confirmed" });
      }
      return NextResponse.json({ error: "Transaction already used for another order" }, { status: 409 });
    }

    console.log("[Chapa Confirm] Confirming order", orderId, "as paid");
    await db
      .update(orders)
      .set({ paymentStatus: "paid" })
      .where(eq(orders.id, orderId));

    await db.insert(transactions).values({
      orderId,
      hotelId: order.hotelId,
      amount: order.totalAmount,
      paymentMethod: "chapa",
      providerReference: providerRef,
      status: "success",
    });
    console.log("[Chapa Confirm] Transaction recorded for order", orderId);

    console.log("[Chapa Confirm] Done — order", orderId, "paid via confirm");

    await logAudit({
      hotelId: order.hotelId,
      userId: null,
      action: 'CONFIRM_PAYMENT',
      entityType: 'transaction',
      entityId: orderId,
      newData: { txRef, amount: order.totalAmount },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Confirm payment error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
