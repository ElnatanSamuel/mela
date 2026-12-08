/**
 * Extract the paid ETB amount from Telebirr / bank receipt OCR text.
 * Prioritizes numbers adjacent to currency/amount keywords, then 2-decimal amounts.
 */
export function extractAmountFromOcrText(
  text: string,
  expectedAmount?: number
): number | null {
  if (!text || typeof text !== "string") return null;

  const candidates: number[] = [];

  const keywordRegex =
    /(?:ETB|Birr|Amount|Total|Paid|Transferred|Debited|Transfer|ብር)\s*[:\-]?\s*([0-9][0-9,]*(?:\.\d{1,2})?)|([0-9][0-9,]*(?:\.\d{1,2})?)\s*[\(\[]?\s*(?:ETB|Birr|ብር)/gi;
  for (const m of text.matchAll(keywordRegex)) {
    const raw = (m[1] || m[2] || "").replace(/,/g, "");
    const num = parseFloat(raw);
    if (Number.isFinite(num) && num > 0 && num < 10_000_000) {
      candidates.push(num);
    }
  }

  if (candidates.length === 0) {
    const decimalRegex = /\b([0-9]{1,6}(?:,[0-9]{3})*\.\d{2})\b/g;
    for (const m of text.matchAll(decimalRegex)) {
      const num = parseFloat(m[1].replace(/,/g, ""));
      if (Number.isFinite(num) && num > 0 && num < 10_000_000) {
        candidates.push(num);
      }
    }
  }

  if (candidates.length === 0) return null;
  if (expectedAmount !== undefined && Number.isFinite(expectedAmount)) {
    return candidates.reduce((best, curr) =>
      Math.abs(curr - expectedAmount) < Math.abs(best - expectedAmount) ? curr : best
    );
  }
  return candidates[0];
}
