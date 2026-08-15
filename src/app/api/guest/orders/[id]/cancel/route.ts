import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: orderId } = await params;
    const { hotelId } = await req.json() as { hotelId?: string };

    if (!hotelId) {
      return NextResponse.json({ error: "hotelId required" }, { status: 400 });
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.hotelId, hotelId)))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.status !== "pending") {
      return NextResponse.json(
        { error: "Only pending orders can be cancelled" },
        { status: 400 }
      );
    }

    await db
      .update(orders)
      .set({ status: "cancelled" })
      .where(eq(orders.id, orderId));

    await db
      .update(orderItems)
      .set({ status: "cancelled" })
      .where(
        and(eq(orderItems.orderId, orderId), eq(orderItems.status, "pending"))
      );

    await logAudit({
      hotelId,
      userId: null,
      action: "CANCEL_ORDER",
      entityType: "order",
      entityId: orderId,
      oldData: { status: order.status },
      newData: { status: "cancelled" },
    });

    return NextResponse.json({ success: true, orderId });
  } catch (err) {
    console.error("Cancel order error:", err);
    return NextResponse.json(
      { error: "Failed to cancel order" },
      { status: 500 }
    );
  }
}
