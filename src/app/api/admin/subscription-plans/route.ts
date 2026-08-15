import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionPlans } from "@/db/schema";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const plans = await db.select().from(subscriptionPlans).orderBy(subscriptionPlans.price);
  return NextResponse.json(plans);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const [newPlan] = await db.insert(subscriptionPlans).values({
    name: body.name,
    price: body.price,
    billingCycle: body.billingCycle || "monthly",
    description: body.description || null,
    features: body.features || [],
  }).returning();

  await logAudit({
    hotelId: "platform",
    userId: roleInfo.userId,
    action: "CREATE_SUBSCRIPTION_PLAN",
    entityType: "subscription_plan",
    entityId: newPlan.id,
    newData: newPlan,
  });

  return NextResponse.json(newPlan);
}
