import { customerProfiles, loyaltyTransactions } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";

type DbOrTx = {
  select: any;
  insert: any;
  update: any;
  execute: any;
};

/**
 * Credits visit stats and loyalty points once an order is confirmed paid.
 * Uses an advisory lock per (hotelId, phone) so concurrent payments do not duplicate profiles.
 */
export async function awardOrderLoyalty(
  tx: DbOrTx,
  params: { hotelId: string; customerPhone: string | null; amount: number; orderId: string },
): Promise<void> {
  const { hotelId, customerPhone, amount, orderId } = params;
  if (!customerPhone || !Number.isFinite(amount) || amount <= 0) return;

  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext(${`${hotelId}:${customerPhone}`}))`
  );

  const [existingCustomer] = await tx
    .select()
    .from(customerProfiles)
    .where(and(eq(customerProfiles.hotelId, hotelId), eq(customerProfiles.phone, customerPhone)))
    .limit(1);

  const loyaltyPointsEarned = Math.floor(amount / 10);
  let customerId = existingCustomer?.id;

  if (existingCustomer) {
    await tx
      .update(customerProfiles)
      .set({
        visitCount: sql`${customerProfiles.visitCount} + 1`,
        totalSpent: sql`${customerProfiles.totalSpent} + ${amount.toFixed(2)}`,
        lastVisit: new Date(),
        loyaltyPoints: sql`${customerProfiles.loyaltyPoints} + ${loyaltyPointsEarned}`,
      })
      .where(eq(customerProfiles.id, existingCustomer.id));
  } else {
    const [inserted] = await tx
      .insert(customerProfiles)
      .values({
        hotelId,
        phone: customerPhone,
        visitCount: 1,
        totalSpent: amount.toFixed(2),
        lastVisit: new Date(),
        loyaltyPoints: loyaltyPointsEarned,
      })
      .returning({ id: customerProfiles.id });
    customerId = inserted?.id;
  }

  if (loyaltyPointsEarned > 0 && customerId) {
    await tx.insert(loyaltyTransactions).values({
      customerId,
      points: loyaltyPointsEarned,
      type: "earn",
      reference: `Order ${orderId.slice(0, 8)}`,
    });
  }
}
