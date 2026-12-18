import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotelUsers } from "@/db/schema";
import { and, eq, ne, or } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { hashPin } from "@/lib/kitchen-auth";

const VALID_ROLES = ["owner", "manager", "waiter", "chef", "kitchen", "biller", "busboy", "cleaner"] as const;

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo || !["owner", "manager", "platform_admin"].includes(roleInfo.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { name, role, pin, payType, payRate } = body;

    const whereClause =
      roleInfo.role === "platform_admin"
        ? eq(hotelUsers.id, id)
        : and(eq(hotelUsers.id, id), eq(hotelUsers.hotelId, roleInfo.hotelId!));

    const [existing] = await db.select().from(hotelUsers).where(whereClause).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    const isOwnerOrAdmin = roleInfo.role === "owner" || roleInfo.role === "platform_admin";
    if ((existing.role === "owner" || role === "owner") && !isOwnerOrAdmin) {
      return NextResponse.json({ error: "Only hotel owners can modify owner accounts" }, { status: 403 });
    }

    const updates: Partial<typeof hotelUsers.$inferInsert> = {};
    if (typeof name === "string" && name.trim()) updates.name = name.trim();
    if (typeof role === "string" && VALID_ROLES.includes(role as any)) updates.role = role as any;
    if (typeof pin === "string") {
      const trimmed = pin.trim();
      if (trimmed.length > 0 && !/^\d{4,6}$/.test(trimmed)) {
        return NextResponse.json({ error: "PIN must be 4-6 digits" }, { status: 400 });
      }
      if (trimmed.length > 0 && existing.hotelId) {
        const [dup] = await db
          .select({ id: hotelUsers.id })
          .from(hotelUsers)
          .where(
            and(
              eq(hotelUsers.hotelId, existing.hotelId),
              or(eq(hotelUsers.pin, hashPin(trimmed)), eq(hotelUsers.pin, trimmed)),
              ne(hotelUsers.id, existing.id)
            )
          )
          .limit(1);
        if (dup) {
          return NextResponse.json({ error: "Another staff member already uses this PIN" }, { status: 409 });
        }
      }
      updates.pin = trimmed ? hashPin(trimmed) : null;
    }
    if (payType === "hourly" || payType === "monthly") updates.payType = payType;
    if (payRate !== undefined) {
      const parsed = parseFloat(String(payRate));
      if (!Number.isFinite(parsed) || parsed < 0) {
        return NextResponse.json({ error: "Invalid pay rate" }, { status: 400 });
      }
      updates.payRate = parsed.toFixed(2);
    }

    const [updated] = await db
      .update(hotelUsers)
      .set(updates)
      .where(eq(hotelUsers.id, existing.id))
      .returning();

    const { pin: _omittedPin, ...safeUpdated } = updated;
    const { pin: _auditPin, ...auditUpdates } = updates;

    await logAudit({
      hotelId: existing.hotelId || "",
      userId: roleInfo.userId,
      action: "UPDATE_STAFF",
      entityType: "user",
      entityId: existing.userId,
      newData: { ...auditUpdates, ...(updates.pin !== undefined ? { pinUpdated: true } : {}) },
    });

    return NextResponse.json({ ...safeUpdated, hasPin: Boolean(_omittedPin) });
  } catch (err: any) {
    console.error("Update staff error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo || !["owner", "manager", "platform_admin"].includes(roleInfo.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { id } = await params;
    const whereClause =
      roleInfo.role === "platform_admin"
        ? eq(hotelUsers.id, id)
        : and(eq(hotelUsers.id, id), eq(hotelUsers.hotelId, roleInfo.hotelId!));

    const [existing] = await db.select().from(hotelUsers).where(whereClause).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }
    if (existing.role === "owner") {
      return NextResponse.json({ error: "Cannot remove hotel owner" }, { status: 400 });
    }

    await db.delete(hotelUsers).where(eq(hotelUsers.id, existing.id));

    const { pin: _omittedOldPin, ...safeExisting } = existing;

    await logAudit({
      hotelId: existing.hotelId || "",
      userId: roleInfo.userId,
      action: "DELETE_STAFF",
      entityType: "user",
      entityId: existing.userId,
      oldData: safeExisting,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Delete staff error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
