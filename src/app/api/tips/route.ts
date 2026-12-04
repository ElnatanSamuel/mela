import { NextResponse } from "next/server";
import { db } from "@/db";
import { tips, orders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { orderId, amount, method } = await req.json();

  if (!orderId || amount === undefined || !method) {
    return NextResponse.json({ error: "orderId, amount, and method are required" }, { status: 400 });
  }

  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return NextResponse.json({ error: "Tip amount must be a positive number" }, { status: 400 });
  }

  const [order] = await db
    .select({ id: orders.id, hotelId: orders.hotelId, tipAmount: orders.tipAmount })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (roleInfo.role !== "platform_admin" && order.hotelId !== roleInfo.hotelId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [tip] = await db.insert(tips).values({
    orderId,
    hotelId: order.hotelId,
    amount: parsedAmount.toFixed(2),
    method,
  }).returning();

  const currentTip = parseFloat(order.tipAmount || "0");
  await db
    .update(orders)
    .set({ tipAmount: (currentTip + parsedAmount).toFixed(2) })
    .where(eq(orders.id, orderId));

  return NextResponse.json(tip);
}
