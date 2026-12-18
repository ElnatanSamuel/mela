import { NextResponse } from "next/server";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import {
  SUBSCRIPTION_PAYMENT_PROVIDERS,
  type PaymentAccount,
} from "@/lib/payment-accounts";

function sanitizeAccounts(raw: unknown): PaymentAccount[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(SUBSCRIPTION_PAYMENT_PROVIDERS);
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : crypto.randomUUID(),
      provider: typeof item.provider === "string" ? item.provider.trim() : "",
      accountName: typeof item.accountName === "string" ? item.accountName.trim() : "",
      accountNumber: typeof item.accountNumber === "string" ? item.accountNumber.trim() : "",
    }))
    .filter(
      (acc) =>
        allowed.has(acc.provider) &&
        acc.accountName.length > 0 &&
        acc.accountNumber.length > 0
    );
}

export async function GET() {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [settings] = await db.select().from(systemSettings).limit(1);
  return NextResponse.json({
    paymentAccounts: Array.isArray(settings?.paymentAccounts)
      ? settings.paymentAccounts
      : [],
  });
}

export async function POST(req: Request) {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const paymentAccounts = sanitizeAccounts(body?.paymentAccounts);

  const [existing] = await db.select().from(systemSettings).limit(1);
  const [updated] = existing
    ? await db
        .update(systemSettings)
        .set({ paymentAccounts, updatedAt: new Date() })
        .where(eq(systemSettings.id, existing.id))
        .returning()
    : await db
        .insert(systemSettings)
        .values({ paymentAccounts })
        .returning();

  await logAudit({
    hotelId: "PLATFORM",
    userId: roleInfo.userId,
    action: "UPDATE_PLATFORM_PAYMENT_ACCOUNTS",
    entityType: "system_settings",
    entityId: updated.id,
    newData: { count: paymentAccounts.length },
  });

  return NextResponse.json({ paymentAccounts: updated.paymentAccounts });
}
