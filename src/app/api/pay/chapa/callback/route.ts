import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, transactions } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { isChapaAmountValid } from "@/lib/order-pricing";

export async function GET(req: Request) {
  return handleCallback(req);
}

export async function POST(req: Request) {
  return handleCallback(req);
}

async function handleCallback(req: Request) {
  try {
    const url = new URL(req.url);
    const params = Object.fromEntries(url.searchParams.entries());
    console.log("[CHAPA CALLBACK PARAMS]", JSON.stringify(params, null, 2));

    const trxRef = url.searchParams.get("trx_ref") || url.searchParams.get("tx_ref");
    const refId = url.searchParams.get("ref_id");
    const status = url.searchParams.get("status");

    if (!trxRef) {
      return new NextResponse("Missing trx_ref", { status: 400 });
    }

    console.log("[Chapa Callback] Processing trx_ref:", trxRef, "ref_id:", refId, "status:", status);

    const secretKey = process.env.CHAPA_SECRET_KEY;
    if (!secretKey) {
      return new NextResponse("Chapa not configured", { status: 500 });
    }

    // Verify with Chapa API
    const verifyRes = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(trxRef)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const verifyData = await verifyRes.json();
    console.log("[CHAPA CALLBACK VERIFY RESPONSE]", JSON.stringify(verifyData, null, 2));

    if (verifyData.status !== "success" || verifyData.data?.status !== "success") {
      console.error("[Chapa Callback] Payment not verified for trx_ref:", trxRef, "response:", JSON.stringify(verifyData, null, 2));
      return new NextResponse("Payment not verified", { status: 400 });
    }

    // Extract order UUID (mela-{uuid}-{ts}) or 8-char prefix (mel-{shortId}-{ts})
    const uuidMatch = trxRef.match(/^mela-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-/i);
    const shortMatch = trxRef.match(/^mel-([0-9a-f]{8})-/i);

    let orderRow: { id: string; hotel_id: string; total_amount: string; payment_status: string } | undefined;
    if (uuidMatch) {
      const [found] = await db
        .select({ id: orders.id, hotel_id: orders.hotelId, total_amount: orders.totalAmount, payment_status: orders.paymentStatus })
        .from(orders)
        .where(eq(orders.id, uuidMatch[1]))
        .limit(1);
      orderRow = found;
    } else if (shortMatch) {
      const rows = await db.execute(
        sql`SELECT id, hotel_id, total_amount, payment_status FROM orders WHERE id::text LIKE ${shortMatch[1] + '%'} LIMIT 1`
      );
      orderRow = rows?.[0] as { id: string; hotel_id: string; total_amount: string; payment_status: string } | undefined;
    } else {
      return new NextResponse("Invalid tx_ref format", { status: 400 });
    }

    if (!orderRow) {
      return new NextResponse("Order not found", { status: 404 });
    }
    const orderId = orderRow.id;
    const hotelId = orderRow.hotel_id;
    const totalAmount = orderRow.total_amount;
    const paymentStatus = orderRow.payment_status;

    if (!isChapaAmountValid(Number(verifyData.data?.amount), Number(totalAmount), verifyData.data?.currency)) {
      return new NextResponse("Paid amount mismatch", { status: 400 });
    }

    const providerRef = refId || verifyData.data?.ref_id || trxRef;
    // Skip if already processed (idempotent)
    const [existingTx] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.providerReference, providerRef))
      .limit(1);
    if (existingTx) {
      return new NextResponse("Already processed", { status: 200 });
    }

    // Skip if already paid
    if (paymentStatus === "paid") {
      return new NextResponse("Already paid", { status: 200 });
    }

    console.log("[Chapa Callback] Marking order", orderId, "as paid");
    await db
      .update(orders)
      .set({ paymentStatus: "paid" })
      .where(eq(orders.id, orderId));

    await db.insert(transactions).values({
      orderId,
      hotelId,
      amount: totalAmount,
      paymentMethod: "chapa",
      providerReference: refId || verifyData.data?.ref_id || trxRef,
      status: "success",
    });

    console.log("[Chapa Callback] Done — order", orderId, "paid, transaction recorded");
    return new NextResponse("OK", { status: 200 });
  } catch (err) {
    console.error("Chapa callback error:", err);
    return new NextResponse("Internal error", { status: 500 });
  }
}
