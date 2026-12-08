import { NextResponse } from "next/server";
import { db } from "@/db";
import { transactions, orders } from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "manager", "platform_admin"].includes(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { reason } = await req.json();

  if (!reason) {
    return NextResponse.json({ error: "Reason is required" }, { status: 400 });
  }

  const [transaction] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.hotelId, roleInfo.hotelId)))
    .limit(1);

  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  if (transaction.status !== "success") {
    return NextResponse.json({ error: "Only successful transactions can be refunded" }, { status: 400 });
  }

  const result = await db.transaction(async (tx) => {
    const [refunded] = await tx
      .update(transactions)
      .set({
        status: "refunded",
        refundedAt: new Date(),
        refundReason: reason,
      })
      .where(and(eq(transactions.id, id), eq(transactions.status, "success")))
      .returning();

    if (!refunded) return null;

    const orderTransactions = await tx
      .select({ id: transactions.id, status: transactions.status })
      .from(transactions)
      .where(eq(transactions.orderId, transaction.orderId));

    const hasSuccessful = orderTransactions.some((t) => t.status === "success");
    const paymentStatus = hasSuccessful ? "partially_paid" : "unpaid";

    await tx
      .update(orders)
      .set({ paymentStatus })
      .where(eq(orders.id, transaction.orderId));

    return { refunded, paymentStatus };
  });

  if (!result) {
    return NextResponse.json({ error: "Transaction was already refunded" }, { status: 409 });
  }

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'REFUND',
    entityType: 'transaction',
    entityId: id,
    oldData: { status: transaction.status, paymentStatus: 'paid' },
    newData: { status: 'refunded', paymentStatus: result.paymentStatus, reason },
  });

  return NextResponse.json(result.refunded);
}
