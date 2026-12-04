/** Pure pricing, payment verification, and CSV-escaping helpers. */

export function calculateOrderTotals(params: {
  subtotal: number;
  vatRate: number;
  serviceChargeRate: number;
  promo?: { discountType: string; discountValue: number } | null;
  tipAmount: number;
}) {
  const { subtotal, vatRate, serviceChargeRate, promo, tipAmount } = params;
  const vatAmount = subtotal * vatRate;
  const serviceCharge = subtotal * serviceChargeRate;
  const totalAmount = subtotal + vatAmount + serviceCharge;

  let discount = 0;
  if (promo) {
    discount =
      promo.discountType === "percentage"
        ? subtotal * (promo.discountValue / 100)
        : promo.discountValue;
    discount = Math.max(0, Math.min(discount, totalAmount));
  }

  const finalAmount = Math.max(0, totalAmount - discount + tipAmount);
  return { vatAmount, serviceCharge, totalAmount, discount, finalAmount };
}

export function isTxRefForOrder(txRef: string, orderId: string): boolean {
  return txRef.includes(orderId) || txRef.startsWith(`mel-${orderId.slice(0, 8)}-`);
}

export function isChapaAmountValid(
  paidAmount: number,
  expectedAmount: number,
  currency: unknown,
): boolean {
  return (
    currency === "ETB" &&
    Number.isFinite(paidAmount) &&
    Number.isFinite(expectedAmount) &&
    paidAmount + 0.01 >= expectedAmount
  );
}

export function csvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function csvRow(values: unknown[]): string {
  return values.map(csvCell).join(",") + "\n";
}
