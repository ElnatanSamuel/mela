import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionInvoices, hotels } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { approveCashSubscription, declineCashSubscription } from "@/lib/actions";

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await db
    .select({
      id: subscriptionInvoices.id,
      hotelId: subscriptionInvoices.hotelId,
      hotelName: hotels.name,
      hotelSlug: hotels.slug,
      subscriptionPlan: hotels.subscriptionPlan,
      amount: subscriptionInvoices.amount,
      status: subscriptionInvoices.status,
      paymentMethod: subscriptionInvoices.paymentMethod,
      paymentReference: subscriptionInvoices.paymentReference,
      description: subscriptionInvoices.description,
      periodStart: subscriptionInvoices.periodStart,
      periodEnd: subscriptionInvoices.periodEnd,
      paidAt: subscriptionInvoices.paidAt,
      createdAt: subscriptionInvoices.createdAt,
    })
    .from(subscriptionInvoices)
    .innerJoin(hotels, eq(subscriptionInvoices.hotelId, hotels.id))
    .orderBy(desc(subscriptionInvoices.createdAt));

  return NextResponse.json(rows);
}

export async function PATCH(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { invoiceId, action } = await req.json();
    if (!invoiceId || !["approve", "decline"].includes(action)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    if (action === "approve") {
      await approveCashSubscription(invoiceId);
    } else {
      await declineCashSubscription(invoiceId);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update request" },
      { status: 500 }
    );
  }
}
