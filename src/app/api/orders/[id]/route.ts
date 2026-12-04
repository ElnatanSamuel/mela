import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, menuItems, hotels, tables } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { logAudit } from "@/lib/audit";
import { checkAndMarkTableIfNeeded } from "@/lib/table-status";

const ORDER_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["served", "cancelled"],
  served: ["completed"],
  completed: [],
  cancelled: [],
};

async function triggerPrint(orderId: string, hotelId: string) {
  try {
    const [order] = await db
      .select({
        totalAmount: orders.totalAmount,
        vatAmount: orders.vatAmount,
        serviceCharge: orders.serviceCharge,
        tableNumber: tables.tableNumber,
      })
      .from(orders)
      .leftJoin(tables, eq(orders.tableId, tables.id))
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) return;

    const [hotel] = await db
      .select({ name: hotels.name, settings: hotels.settings })
      .from(hotels)
      .where(eq(hotels.id, hotelId))
      .limit(1);

    if (!hotel) return;

    const items = await db
      .select({
        name: menuItems.name,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
      })
      .from(orderItems)
      .leftJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
      .where(eq(orderItems.orderId, orderId));

    const { buildReceipt } = await import("@/lib/printer");

    const receipt = buildReceipt({
      hotelName: hotel.name,
      tableNumber: order.tableNumber || "Unknown",
      orderNumber: orderId.slice(0, 8),
      items: items.map((i) => ({
        name: i.name || "Item",
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      totalAmount: order.totalAmount,
      vatAmount: order.vatAmount,
      serviceCharge: order.serviceCharge,
      timestamp: new Date(),
    });

    const settings = hotel.settings as any;
    if (settings?.printerIp) {
      const { sendRawToPrinter } = await import("@/lib/printer-tcp");
      await sendRawToPrinter(
        settings.printerIp,
        Number(settings.printerPort || 9100),
        receipt,
      );
    }
  } catch (e) {
    console.error("Print trigger failed:", e);
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Try Supabase auth first, then kitchen-session cookie
  let hotelId: string | null = null;

  const roleInfo = await getUserRole();
  if (roleInfo?.hotelId) {
    hotelId = roleInfo.hotelId;
  } else {
    const kitchenSession = await getKitchenSession(req);
    if (kitchenSession) {
      hotelId = kitchenSession.hotelId;
    }
  }

  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { id: orderId } = await params;

  const [currentOrder] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.hotelId, hotelId)))
    .limit(1);

  if (!currentOrder) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (body.status) {
    const allowed = ORDER_STATUS_TRANSITIONS[currentOrder.status] || [];
    if (!allowed.includes(body.status)) {
      return NextResponse.json(
        { error: `Cannot transition from ${currentOrder.status} to ${body.status}` },
        { status: 400 }
      );
    }
  }

  const updateData: any = {};
  if (body.status) updateData.status = body.status;
  if (body.paymentStatus) updateData.paymentStatus = body.paymentStatus;

  const [updatedOrder] = await db
    .update(orders)
    .set(updateData)
    .where(and(
      eq(orders.id, orderId),
      eq(orders.hotelId, hotelId)
    ))
    .returning();

  if (!updatedOrder) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (body.status) {
    await logAudit({
      hotelId,
      userId: roleInfo?.userId || null,
      action: "UPDATE_ORDER_STATUS",
      entityType: "order",
      entityId: orderId,
      oldData: { status: currentOrder.status },
      newData: { status: body.status },
    });

    if (["completed", "cancelled"].includes(body.status)) {
      await checkAndMarkTableIfNeeded(orderId, hotelId);
    }
  }

  if (body.status === "confirmed") {
    triggerPrint(orderId, hotelId);
  }

  return NextResponse.json(updatedOrder);
}
