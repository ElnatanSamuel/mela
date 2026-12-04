import { NextResponse } from "next/server";
import { confirmSubscriptionByTxRef } from "@/lib/subscription-chapa";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const trxRef = searchParams.get("trx_ref");

    if (!trxRef) {
      return new NextResponse("Missing trx_ref", { status: 400 });
    }

    const result = await confirmSubscriptionByTxRef({ txRef: trxRef });
    if (!result.ok) {
      return new NextResponse(result.error || "Payment not verified", { status: result.status || 400 });
    }

    return new NextResponse(result.alreadyPaid ? "Already processed" : "OK", { status: 200 });
  } catch (err) {
    console.error("Subscription callback error:", err);
    return new NextResponse("Internal error", { status: 500 });
  }
}
