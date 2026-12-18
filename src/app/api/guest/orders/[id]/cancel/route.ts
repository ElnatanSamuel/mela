import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/db";
import { orders, orderItems } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { canGuestCancelOrder } from "@/lib/order-rules";
import { verifyGuestOrderToken } from "@/lib/kitchen-auth";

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

    const cookieStore = await cookies();
    const guestToken = cookieStore.get(`tona-guest-order-${orderId}`)?.value;
    const isValidToken = await verifyGuestOrderToken(guestToken, orderId, hotelId);
    if (!isValidToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.hotelId, hotelId)))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!canGuestCancelOrder(order)) {
      const msg =
        order.paymentStatus !== "unpaid"
          ? "Paid orders cannot be cancelled online"
          : "Only pending orders can be cancelled";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const [cancelled] = await db
      .update(orders)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.hotelId, hotelId),
          eq(orders.status, "pending"),
          eq(orders.paymentStatus, "unpaid")
        )
      )
      .returning({ id: orders.id });

    if (!cancelled) {
      return NextResponse.json(
        { error: "Order can no longer be cancelled" },
        { status: 409 }
      );
    }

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
