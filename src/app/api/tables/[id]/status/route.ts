import { NextResponse } from "next/server";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { markTableFree } from "@/lib/table-status";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { status } = await req.json();

  if (status !== "free") {
    return NextResponse.json(
      { error: "Only manual transition to 'free' is allowed" },
      { status: 400 }
    );
  }

  const [current] = await db
    .select({ status: tables.status })
    .from(tables)
    .where(and(eq(tables.id, id), eq(tables.hotelId, roleInfo.hotelId)))
    .limit(1);

  if (!current) {
    return NextResponse.json({ error: "Table not found" }, { status: 404 });
  }

  if (current.status === "free") {
    return NextResponse.json({ error: "Table is already free" }, { status: 400 });
  }

  await markTableFree(id);

  await logAudit({
    hotelId: roleInfo.hotelId,
    userId: roleInfo.userId,
    action: "MARK_TABLE_FREE",
    entityType: "table",
    entityId: id,
    oldData: { status: current.status },
    newData: { status: "free" },
  });

  return NextResponse.json({ success: true, tableId: id, status: "free" });
}
