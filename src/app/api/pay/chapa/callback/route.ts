import { NextResponse } from "next/server";
import { confirmOrderByTxRef } from "@/lib/order-chapa";

export async function GET(req: Request) {
  return handleCallback(req);
}

export async function POST(req: Request) {
  return handleCallback(req);
}

async function handleCallback(req: Request) {
  try {
    const url = new URL(req.url);
    const trxRef = url.searchParams.get("trx_ref") || url.searchParams.get("tx_ref");
    const refId = url.searchParams.get("ref_id");

    if (!trxRef) {
      return new NextResponse("Missing trx_ref", { status: 400 });
    }

    const result = await confirmOrderByTxRef({ txRef: trxRef, refId });
    if (!result.ok) {
      return new NextResponse(result.error || "Payment not verified", {
        status: result.status || 400,
      });
    }

    return new NextResponse(result.alreadyPaid ? "Already processed" : "OK", { status: 200 });
  } catch (err) {
    console.error("Chapa callback error:", err);
    return new NextResponse("Internal error", { status: 500 });
  }
}
