export interface PaymentAccount {
  id: string;
  provider: string;
  accountName: string;
  accountNumber: string;
}

export const SUBSCRIPTION_PAYMENT_PROVIDERS = ["CBE", "Telebirr"] as const;

export const ETHIOPIAN_PAYMENT_PROVIDERS = [
  "Telebirr",
  "CBE",
  "Dashen Bank",
  "Awash Bank",
  "Bank of Abyssinia",
  "CBE Birr",
  "Wegagen Bank",
  "Cooperative Bank of Oromia",
  "M-Pesa",
] as const;

/**
 * Extracts a transaction reference ID (and optional ETB amount) from either a
 * raw transaction number or a full CBE / Telebirr SMS message.
 */
export function parsePaymentSmsOrTxn(
  rawInput: string,
  expectedAmount?: number
): { txId: string | null; detectedAmount: number | null; isSms: boolean } {
  const input = rawInput.trim();
  if (!input) return { txId: null, detectedAmount: null, isSms: false };

  const isSms = input.includes(" ") || input.length > 32;
  if (!isSms) {
    const cleaned = input.replace(/[^a-zA-Z0-9\-_]/g, "");
    return {
      txId: cleaned.length >= 4 ? cleaned : null,
      detectedAmount: null,
      isSms: false,
    };
  }

  // Extract amount from SMS if present
  let detectedAmount: number | null = null;
  const amountCandidates: number[] = [];
  const amtRegex =
    /(?:ETB|Birr|Amount|Total|Paid|Transferred|Debited|ብር)\s*[:\-]?\s*([0-9][0-9,]*(?:\.\d{1,2})?)|([0-9][0-9,]*(?:\.\d{1,2})?)\s*(?:ETB|Birr|ብር)/gi;
  for (const m of input.matchAll(amtRegex)) {
    const num = parseFloat((m[1] || m[2] || "").replace(/,/g, ""));
    if (Number.isFinite(num) && num > 0 && num < 10_000_000) {
      amountCandidates.push(num);
    }
  }
  if (amountCandidates.length > 0) {
    detectedAmount =
      expectedAmount !== undefined && Number.isFinite(expectedAmount)
        ? amountCandidates.reduce((best, curr) =>
            Math.abs(curr - expectedAmount) < Math.abs(best - expectedAmount)
              ? curr
              : best
          )
        : amountCandidates[0];
  }

  // Extract CBE (FT..., Ref No ...) or Telebirr (transaction number is ...) ID
  const patterns = [
    /(?:transaction\s*(?:number|no\.?|id)|txn\s*(?:no\.?|id)?|ref(?:\s*no\.?)?)\s*(?:is|:|#)?\s*([A-Z0-9]{6,32})/i,
    /\b(FT[A-Z0-9]{8,20})\b/i,
    /\b([A-Z]{1,4}[0-9]{2,}[A-Z0-9]{4,})\b/,
  ];

  for (const re of patterns) {
    const match = input.match(re);
    if (match?.[1]) {
      return { txId: match[1].trim(), detectedAmount, isSms: true };
    }
  }

  return { txId: null, detectedAmount, isSms: true };
}
