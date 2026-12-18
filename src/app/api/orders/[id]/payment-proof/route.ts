import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { uploadHotelAsset, UploadValidationError } from "@/lib/storage";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const roleInfo = await getUserRole();
    const kitchenSession = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
    const hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;
    const userRole = roleInfo?.role || kitchenSession?.role;

    if (!hotelId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!["owner", "manager", "biller", "waiter", "platform_admin"].includes(userRole || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.hotelId, hotelId)))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ error: "Order is already paid" }, { status: 400 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;
    const rawOcrAmount = formData.get("ocrAmount") as string | null;

    const url = await uploadHotelAsset(file, "receipts");

    const expected = parseFloat(order.totalAmount || "0");
    const detected = rawOcrAmount ? parseFloat(rawOcrAmount) : NaN;

    let ocrStatus: "matched" | "mismatch" | "unreadable" = "unreadable";
    let ocrAmount: string | null = null;

    if (Number.isFinite(detected) && detected > 0) {
      ocrAmount = detected.toFixed(2);
      ocrStatus = Math.abs(detected - expected) <= 1 ? "matched" : "mismatch";
    }

    const [updated] = await db
      .update(orders)
      .set({
        paymentProofUrl: url,
        ocrAmount,
        ocrStatus,
        ...(ocrStatus === "matched" ? { paymentStatus: "paid" as const } : {}),
      })
      .where(eq(orders.id, order.id))
      .returning();

    await logAudit({
      hotelId,
      userId: roleInfo?.userId || null,
      action: "UPLOAD_PAYMENT_PROOF",
      entityType: "order",
      entityId: order.id,
      newData: { paymentProofUrl: url, ocrAmount, ocrStatus },
    });

    return NextResponse.json({
      paymentProofUrl: updated.paymentProofUrl,
      ocrAmount: updated.ocrAmount,
      ocrStatus: updated.ocrStatus,
      paymentStatus: updated.paymentStatus,
    });
  } catch (err) {
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Payment proof upload error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
