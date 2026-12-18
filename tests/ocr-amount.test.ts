import test from "node:test";
import assert from "node:assert/strict";
import { extractAmountFromOcrText } from "../src/lib/ocr-amount.ts";

test("extracts ETB amount from Telebirr receipt text", () => {
  const sample = `
    telebirr
    Transaction Successful
    Amount: 1,250.00 ETB
    Fee: 0.00 ETB
    Ref: BGT892312
  `;
  assert.equal(extractAmountFromOcrText(sample, 1250), 1250);
});

test("extracts Birr amount without keyword prefix", () => {
  const sample = "Transferred 480.50 Birr to Tona Hotel";
  assert.equal(extractAmountFromOcrText(sample, 480.5), 480.5);
});

test("extracts ETB amount from CBE receipt text", () => {
  const sample = `
    Commercial Bank of Ethiopia
    Transaction Completed
    Transferred Amount : ETB 850.00
    Commission : ETB 0.00
    Reference: FT241204XYZ
  `;
  assert.equal(extractAmountFromOcrText(sample, 850), 850);
});

test("returns null when no amount is present", () => {
  assert.equal(extractAmountFromOcrText("Receipt blurry unreadable"), null);
});
