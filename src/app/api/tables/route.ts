import { NextResponse } from "next/server";
import { db } from "@/db";
import { tables, hotels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession } from "@/lib/kitchen-auth";
import { canManageHotelResources } from "@/lib/menu-table-validation";

export async function GET(req: Request) {
  const roleInfo = await getUserRole();
  const kitchenSession = !roleInfo?.hotelId ? await getKitchenSession(req) : null;
  const hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;
  if (!hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const hotelTables = await db
    .select({
      id: tables.id,
      tableNumber: tables.tableNumber,
      capacity: tables.capacity,
      status: tables.status,
      hotelSlug: hotels.slug,
    })
    .from(tables)
    .innerJoin(hotels, eq(tables.hotelId, hotels.id))
    .where(eq(tables.hotelId, hotelId));

  return NextResponse.json(hotelTables);
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageHotelResources(roleInfo.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { tableNumber } = await req.json();
  if (typeof tableNumber !== "string" || !tableNumber.trim()) {
    return NextResponse.json({ error: "tableNumber is required" }, { status: 400 });
  }

  const [newTable] = await db.insert(tables).values({
    hotelId: roleInfo.hotelId,
    tableNumber: tableNumber.trim(),
  }).returning();

  return NextResponse.json(newTable);
}
