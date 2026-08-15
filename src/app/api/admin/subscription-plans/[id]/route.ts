import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionPlans } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  const [updated] = await db
    .update(subscriptionPlans)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(subscriptionPlans.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: "platform",
    userId: roleInfo.userId,
    action: "UPDATE_SUBSCRIPTION_PLAN",
    entityType: "subscription_plan",
    entityId: updated.id,
    newData: body,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const [deleted] = await db
    .delete(subscriptionPlans)
    .where(eq(subscriptionPlans.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  await logAudit({
    hotelId: "platform",
    userId: roleInfo.userId,
    action: "DELETE_SUBSCRIPTION_PLAN",
    entityType: "subscription_plan",
    entityId: deleted.id,
  });

  return NextResponse.json({ message: "Deleted", id: deleted.id });
}
