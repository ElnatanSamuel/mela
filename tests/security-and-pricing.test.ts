import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateOrderTotals,
  isTxRefForOrder,
  isChapaAmountValid,
  csvCell,
  csvRow,
} from "../src/lib/order-pricing.ts";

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
  assert.equal(isTxRefForOrder(`mela-${orderId}-1700000000`, orderId), true);
  assert.equal(isTxRefForOrder("mel-12345678-1700000000", orderId), true);
  assert.equal(isTxRefForOrder("mel-99999999-1700000000", orderId), false);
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
