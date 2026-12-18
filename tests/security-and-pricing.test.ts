import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateOrderTotals,
  isTxRefForOrder,
  isChapaAmountValid,
  csvCell,
  csvRow,
} from "../src/lib/order-pricing.ts";
import { parsePaymentSmsOrTxn } from "../src/lib/payment-accounts.ts";

test("calculateOrderTotals caps percentage and fixed discounts at order total", () => {
  const res = calculateOrderTotals({
    subtotal: 100,
    vatRate: 0.15,
    serviceChargeRate: 0.1,
    promo: { discountType: "fixed", discountValue: 9999 },
    tipAmount: 10,
  });

  assert.equal(res.totalAmount, 125);
  assert.equal(res.discount, 125);
  assert.equal(res.finalAmount, 10);
});

test("calculateOrderTotals applies percentage promo to subtotal and adds tip", () => {
  const res = calculateOrderTotals({
    subtotal: 200,
    vatRate: 0.15,
    serviceChargeRate: 0.1,
    promo: { discountType: "percentage", discountValue: 10 },
    tipAmount: 20,
  });

  assert.equal(res.vatAmount, 30);
  assert.equal(res.serviceCharge, 20);
  assert.equal(res.discount, 20);
  assert.equal(res.finalAmount, 250);
});

test("isTxRefForOrder matches full UUID and short prefix formats only", () => {
  const orderId = "12345678-aaaa-bbbb-cccc-1234567890ab";
  assert.equal(isTxRefForOrder(`tona-${orderId}-1700000000`, orderId), true);
  assert.equal(isTxRefForOrder("ton-12345678-1700000000", orderId), true);
  assert.equal(isTxRefForOrder("ton-99999999-1700000000", orderId), false);
});

test("isChapaAmountValid rejects underpayment and non-ETB currency", () => {
  assert.equal(isChapaAmountValid(100, 100, "ETB"), true);
  assert.equal(isChapaAmountValid(1, 100, "ETB"), false);
  assert.equal(isChapaAmountValid(100, 100, "USD"), false);
  assert.equal(isChapaAmountValid(Number.NaN, 100, "ETB"), false);
});

test("csvCell neutralizes formula prefixes and quotes commas/quotes", () => {
  assert.equal(csvCell("=CMD('calc')"), "'=CMD('calc')");
  assert.equal(csvCell("+1+1"), "'+1+1");
  assert.equal(csvCell('Table "1", VIP'), '"Table ""1"", VIP"');
  assert.equal(csvRow(["a", "=b", "c,d"]), "a,'=b,\"c,d\"\n");
});

test("parsePaymentSmsOrTxn extracts transaction ID and amount from CBE/Telebirr SMS or raw txn", () => {
  const raw = parsePaymentSmsOrTxn("FT24312ABCD99");
  assert.equal(raw.txId, "FT24312ABCD99");
  assert.equal(raw.isSms, false);

  const telebirrSms = parsePaymentSmsOrTxn(
    "Dear Customer, You have transferred ETB 1,500.00 to Tona on 08/12/2026. Your transaction number is B8K2910XY.",
    1500
  );
  assert.equal(telebirrSms.txId, "B8K2910XY");
  assert.equal(telebirrSms.detectedAmount, 1500);
  assert.equal(telebirrSms.isSms, true);

  const cbeSms = parsePaymentSmsOrTxn(
    "Dear Customer, your account has been debited ETB 499.00. Ref No FT24340XYZ12.",
    499
  );
  assert.equal(cbeSms.txId, "FT24340XYZ12");
  assert.equal(cbeSms.detectedAmount, 499);
});
