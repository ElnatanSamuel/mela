import { NextResponse } from "next/server";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { tableNumbers, sectionId, capacity } = await req.json();
  const cleaned = Array.isArray(tableNumbers)
    ? tableNumbers.map((num: unknown) => String(num ?? "").trim()).filter(Boolean)
    : [];

  if (cleaned.length === 0) {
    return NextResponse.json({ error: "tableNumbers array is required" }, { status: 400 });
  }

  const safeCapacity = Math.max(1, Number(capacity) || 4);
  const values = cleaned.map((tableNumber) => ({
    hotelId: roleInfo.hotelId!,
    tableNumber,
    sectionId: sectionId || null,
    capacity: safeCapacity,
  }));

  const created = await db.insert(tables).values(values).returning();

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: 'CREATE_TABLES',
    entityType: 'table',
    newData: { count: created.length },
  });

  return NextResponse.json({ count: created.length, tables: created });
}
