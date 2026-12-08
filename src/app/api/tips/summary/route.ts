import { NextResponse } from "next/server";
import { db } from "@/db";
import { tips } from "@/db/schema";
import { eq, and, gte, sql } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getAddisDateString, getAddisDayBounds } from "@/lib/order-rules";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const hotelIdParam = searchParams.get("hotelId");

  const roleInfo = await getUserRole();
  if (!roleInfo) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const hotelId = roleInfo.role === "platform_admin" && hotelIdParam ? hotelIdParam : roleInfo.hotelId;

  if (!hotelId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const today = getAddisDayBounds(getAddisDateString()).dayStart;

  const [summary] = await db
    .select({
      todayTotal: sql<number>`coalesce(sum(cast(${tips.amount} as numeric)), 0)`,
      count: sql<number>`count(*)`,
      cashTotal: sql<number>`coalesce(sum(case when ${tips.method} = 'cash' then cast(${tips.amount} as numeric) else 0 end), 0)`,
      digitalTotal: sql<number>`coalesce(sum(case when ${tips.method} = 'digital' then cast(${tips.amount} as numeric) else 0 end), 0)`,
    })
    .from(tips)
    .where(and(eq(tips.hotelId, hotelId), gte(tips.createdAt, today)));

  return NextResponse.json(summary);
}
