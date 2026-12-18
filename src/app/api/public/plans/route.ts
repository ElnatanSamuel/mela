import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionPlans } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const plans = await db
      .select({
        id: subscriptionPlans.id,
        name: subscriptionPlans.name,
        price: subscriptionPlans.price,
        billingCycle: subscriptionPlans.billingCycle,
        features: subscriptionPlans.features,
        description: subscriptionPlans.description,
      })
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.isActive, true))
      .orderBy(subscriptionPlans.price);

    return NextResponse.json(plans);
  } catch (err) {
    console.error("Failed to fetch public plans:", err);
    return NextResponse.json({ error: "Failed to load plans" }, { status: 500 });
  }
}
