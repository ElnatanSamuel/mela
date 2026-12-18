import { NextResponse } from "next/server";
import { db } from "@/db";
import { hotels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { getKitchenSession, isOperationalKioskRole } from "@/lib/kitchen-auth";
import { isDisallowedPrinterHost, sendRawToPrinter } from "@/lib/printer-tcp";

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  const rawKitchen = roleInfo?.hotelId ? null : await getKitchenSession(req);
  const kitchenSession = rawKitchen && isOperationalKioskRole(rawKitchen.role) ? rawKitchen : null;
  const hotelId = roleInfo?.hotelId || kitchenSession?.hotelId;

  if (!hotelId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data } = await req.json();
  if (!Array.isArray(data) || data.length === 0) {
    return NextResponse.json({ error: "Missing print data" }, { status: 400 });
  }

  const [hotel] = await db
    .select({ settings: hotels.settings })
    .from(hotels)
    .where(eq(hotels.id, hotelId))
    .limit(1);

  const settings = (hotel?.settings as any) || {};
  const printerIp = settings.printerIp;
  const printerPort = Number(settings.printerPort || 9100);

  if (!printerIp || typeof printerIp !== "string" || isDisallowedPrinterHost(printerIp)) {
    return NextResponse.json({ error: "Printer not configured or invalid host" }, { status: 400 });
  }
  if (!Number.isInteger(printerPort) || printerPort < 1 || printerPort > 65535) {
    return NextResponse.json({ error: "Invalid printer port" }, { status: 400 });
  }

  try {
    await sendRawToPrinter(printerIp, printerPort, data);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Print error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
