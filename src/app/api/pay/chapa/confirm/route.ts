import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { confirmOrderByTxRef } from "@/lib/order-chapa";

export async function POST(req: Request) {
  try {
    const { orderId, txRef } = await req.json();

    if (!orderId || !txRef) {
      return NextResponse.json({ error: "orderId and txRef required" }, { status: 400 });
    }

    const result = await confirmOrderByTxRef({
      txRef,
      expectedOrderId: orderId,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    if (result.alreadyPaid) {
      return NextResponse.json({ success: true, message: "Already confirmed" });
    }

    if (result.hotelId) {
      await logAudit({
        hotelId: result.hotelId,
        userId: null,
        action: "CONFIRM_PAYMENT",
        entityType: "transaction",
        entityId: orderId,
        newData: { txRef, amount: result.totalAmount },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Confirm payment error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
