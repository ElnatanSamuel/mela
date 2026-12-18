import { db } from "@/db";
import { orders, transactions } from "@/db/schema";
import { and, eq, ne, sql } from "drizzle-orm";
import { isChapaAmountValid, isTxRefForOrder } from "@/lib/order-pricing";
import { awardOrderLoyalty } from "@/lib/loyalty";

export interface OrderPaymentResult {
  ok: boolean;
  alreadyPaid?: boolean;
  orderId?: string;
  hotelId?: string;
  totalAmount?: string;
  error?: string;
  status?: number;
}

/**
 * Verifies a Chapa transaction reference against Chapa's API and atomically
 * marks the matching order as paid while recording the transaction row.
 */
export async function confirmOrderByTxRef(params: {
  txRef: string;
  expectedOrderId?: string;
  refId?: string | null;
}): Promise<OrderPaymentResult> {
  const { txRef, expectedOrderId, refId } = params;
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

  let orderRow:
    | { id: string; hotelId: string; totalAmount: string; paymentStatus: string }
    | undefined;

  if (expectedOrderId) {
    if (!isTxRefForOrder(txRef, expectedOrderId)) {
      return { ok: false, error: "Transaction reference does not match order", status: 400 };
    }
    const [found] = await db
      .select({
        id: orders.id,
        hotelId: orders.hotelId,
        totalAmount: orders.totalAmount,
        paymentStatus: orders.paymentStatus,
      })
      .from(orders)
      .where(eq(orders.id, expectedOrderId))
      .limit(1);
    orderRow = found;
  } else {
    const uuidMatch = txRef.match(
      /^tona-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-/i
    );
    const shortMatch = txRef.match(/^ton-([0-9a-f]{8})-/i);

    if (uuidMatch) {
      const [found] = await db
        .select({
          id: orders.id,
          hotelId: orders.hotelId,
          totalAmount: orders.totalAmount,
          paymentStatus: orders.paymentStatus,
        })
        .from(orders)
        .where(eq(orders.id, uuidMatch[1]))
        .limit(1);
      orderRow = found;
    } else if (shortMatch) {
      const rows = await db.execute(
        sql`SELECT id, hotel_id AS "hotelId", total_amount AS "totalAmount", payment_status AS "paymentStatus" FROM orders WHERE id::text LIKE ${shortMatch[1] + "%"} LIMIT 1`
      );
      orderRow = rows?.[0] as typeof orderRow;
    } else {
      return { ok: false, error: "Invalid tx_ref format", status: 400 };
    }
  }

  if (!orderRow) {
    return { ok: false, error: "Order not found", status: 404 };
  }

  if (
    !isChapaAmountValid(
      Number(verifyData.data?.amount),
      Number(orderRow.totalAmount),
      verifyData.data?.currency
    )
  ) {
    return { ok: false, error: "Paid amount mismatch", status: 400 };
  }

  if (orderRow.paymentStatus === "paid") {
    return { ok: true, alreadyPaid: true, orderId: orderRow.id };
  }

  const providerRef = refId || verifyData.data?.ref_id || txRef;
  const [existingTx] = await db
    .select({ orderId: transactions.orderId })
    .from(transactions)
    .where(eq(transactions.providerReference, providerRef))
    .limit(1);

  if (existingTx) {
    if (existingTx.orderId === orderRow.id) {
      return { ok: true, alreadyPaid: true, orderId: orderRow.id };
    }
    return { ok: false, error: "Transaction already used for another order", status: 409 };
  }

  const didConfirm = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(orders)
      .set({ paymentStatus: "paid" })
      .where(and(eq(orders.id, orderRow.id), ne(orders.paymentStatus, "paid")))
      .returning({
        id: orders.id,
        customerPhone: orders.customerPhone,
        totalAmount: orders.totalAmount,
      });

    if (!updated) return false;

    await tx.insert(transactions).values({
      orderId: orderRow.id,
      hotelId: orderRow.hotelId,
      amount: orderRow.totalAmount,
      paymentMethod: "chapa",
      providerReference: providerRef,
      status: "success",
    });

    await awardOrderLoyalty(tx, {
      hotelId: orderRow.hotelId,
      customerPhone: updated.customerPhone,
      amount: Number(updated.totalAmount),
      orderId: orderRow.id,
    });
    return true;
  });

  return {
    ok: true,
    alreadyPaid: !didConfirm,
    orderId: orderRow.id,
    hotelId: orderRow.hotelId,
    totalAmount: orderRow.totalAmount,
  };
}
