import { NextResponse } from "next/server";
import { getUserRole } from "@/lib/auth-utils";
import { confirmSubscriptionByTxRef } from "@/lib/subscription-chapa";

export async function POST(req: Request) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo || !roleInfo.hotelId || !["owner", "manager"].includes(roleInfo.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { txRef } = await req.json();
    if (!txRef || typeof txRef !== "string") {
      return NextResponse.json({ error: "txRef required" }, { status: 400 });
    }

    const result = await confirmSubscriptionByTxRef({
      txRef,
      hotelId: roleInfo.hotelId,
      userId: roleInfo.userId,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json({ success: true, alreadyPaid: result.alreadyPaid });
  } catch (err: any) {
    console.error("Subscription confirm error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
