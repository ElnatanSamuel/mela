import { NextResponse } from "next/server";
import { db } from "@/db";
import { menuModifiers, menuItems, hotels } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const menuItemId = searchParams.get("menuItemId");

  if (!menuItemId) {
    return NextResponse.json({ error: "menuItemId query param is required" }, { status: 400 });
  }

  const modifiers = await db
    .select({
      id: menuModifiers.id,
      hotelId: menuModifiers.hotelId,
      menuItemId: menuModifiers.menuItemId,
      name: menuModifiers.name,
      nameAm: menuModifiers.nameAm,
      priceModifier: menuModifiers.priceModifier,
      type: menuModifiers.type,
      isAvailable: menuModifiers.isAvailable,
      createdAt: menuModifiers.createdAt,
    })
    .from(menuModifiers)
    .innerJoin(menuItems, eq(menuModifiers.menuItemId, menuItems.id))
    .innerJoin(hotels, eq(menuItems.hotelId, hotels.id))
    .where(
      and(
        eq(menuModifiers.menuItemId, menuItemId),
        eq(menuModifiers.isAvailable, true),
        eq(hotels.status, "approved")
      )
    )
    .orderBy(menuModifiers.type);

  return NextResponse.json(modifiers);
}
