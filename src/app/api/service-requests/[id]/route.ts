import { NextResponse } from "next/server";
import { db } from "@/db";
import { serviceRequests } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession, isOperationalKioskRole } from "@/lib/kitchen-auth";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const roleInfo = await getUserRole();
  const rawKitchen = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
  const kitchenSession = rawKitchen && isOperationalKioskRole(rawKitchen.role) ? rawKitchen : null;
  const hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;
  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { status } = await req.json();

  if (!["acknowledged", "resolved"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const [updated] = await db
    .update(serviceRequests)
    .set({ status })
    .where(and(eq(serviceRequests.id, id), eq(serviceRequests.hotelId, hotelId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logAudit({
    hotelId,
    userId: roleInfo?.userId || kitchenSession?.userId || null,
    action: 'UPDATE_SERVICE_REQUEST',
    entityType: 'service_request',
    entityId: id,
    newData: { status },
  });

  return NextResponse.json(updated);
}
