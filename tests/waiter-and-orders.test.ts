import test from "node:test";
import assert from "node:assert/strict";
import {
  ORDER_STATUS_TRANSITIONS,
  isValidPaymentStatus,
  canConfirmOrderPayment,
  shouldRestoreInventoryOnCancel,
  canGuestCancelOrder,
  getAddisDateString,
  getAddisDayBounds,
  getAddisMonthBounds,
  resolveEffectiveAssignedTableIds,
} from "../src/lib/order-rules.ts";
import {
  signKitchenSession,
  verifyKitchenSessionToken,
  signInviteToken,
} from "../src/lib/kitchen-auth.ts";

test("getAddisDateString shifts late-night UTC into East Africa Time (UTC+3)", () => {
  // 2026-12-04T22:30:00Z is 2026-12-05 01:30 in Addis Ababa (UTC+3)
  const lateUtc = new Date("2026-12-04T22:30:00.000Z");
  assert.equal(getAddisDateString(lateUtc), "2026-12-05");

  const { dayStart, dayEnd } = getAddisDayBounds("2026-12-05");
  assert.equal(dayStart.toISOString(), "2026-12-04T21:00:00.000Z");
  assert.equal(dayEnd.toISOString(), "2026-12-05T21:00:00.000Z");

  const dec = getAddisMonthBounds("2026-12");
  assert.equal(dec.yearMonth, "2026-12");
  assert.equal(dec.start.toISOString(), "2026-11-30T21:00:00.000Z");
  assert.equal(dec.end.toISOString(), "2026-12-31T20:59:59.999Z");
});

test("ORDER_STATUS_TRANSITIONS and isValidPaymentStatus enforce valid states", () => {
  assert.ok(ORDER_STATUS_TRANSITIONS.pending.includes("preparing"));
  assert.ok(ORDER_STATUS_TRANSITIONS.preparing.includes("served"));
  assert.equal(ORDER_STATUS_TRANSITIONS.completed.length, 0);

  assert.equal(isValidPaymentStatus("paid"), true);
  assert.equal(isValidPaymentStatus("unpaid"), true);
  assert.equal(isValidPaymentStatus("partially_paid"), true);
  assert.equal(isValidPaymentStatus("failed"), true);
  assert.equal(isValidPaymentStatus("refunded"), false);
  assert.equal(isValidPaymentStatus("hacked"), false);
  assert.equal(isValidPaymentStatus(null), false);

  assert.equal(canConfirmOrderPayment("owner"), true);
  assert.equal(canConfirmOrderPayment("manager"), true);
  assert.equal(canConfirmOrderPayment("biller"), true);
  assert.equal(canConfirmOrderPayment("waiter"), false);
  assert.equal(canConfirmOrderPayment("kitchen"), false);
  assert.equal(canConfirmOrderPayment(undefined), false);

  assert.equal(shouldRestoreInventoryOnCancel("pending"), false);
  assert.equal(shouldRestoreInventoryOnCancel("preparing"), true);
  assert.equal(shouldRestoreInventoryOnCancel("ready"), true);
  assert.equal(shouldRestoreInventoryOnCancel("cancelled"), false);

  assert.equal(canGuestCancelOrder({ status: "pending", paymentStatus: "unpaid" }), true);
  assert.equal(canGuestCancelOrder({ status: "pending", paymentStatus: "paid" }), false);
  assert.equal(canGuestCancelOrder({ status: "confirmed", paymentStatus: "unpaid" }), false);
});

test("signKitchenSession and verifyKitchenSessionToken round-trip and reject tampered tokens", async () => {
  process.env.JWT_SECRET = "test-secret-key-for-unit-tests-only-1234";
  const token = await signKitchenSession({
    hotelId: "hotel-1",
    hotelName: "Test Hotel",
    staffName: "Abebe",
    role: "waiter",
    userId: "user-1",
  });

  const decoded = await verifyKitchenSessionToken(token);
  assert.equal(decoded?.hotelId, "hotel-1");
  assert.equal(decoded?.userId, "user-1");
  assert.equal(decoded?.role, "waiter");

  assert.equal(await verifyKitchenSessionToken(undefined), null);
  assert.equal(await verifyKitchenSessionToken(`${token}tamper`), null);

  const inviteToken = await signInviteToken("test@example.com");
  assert.equal(await verifyKitchenSessionToken(inviteToken), null);
});

test("resolveEffectiveAssignedTableIds shifts unclocked waiter tables to clocked-in waiters", () => {
  const allAssignments = [
    { tableId: "t1", userId: "w1" },
    { tableId: "t2", userId: "w2" },
    { tableId: "t3", userId: "w2" },
  ];

  const w1Tables = resolveEffectiveAssignedTableIds({
    userId: "w1",
    allAssignments,
    clockedInWaiterIds: ["w1", "w3"],
  });
  const w3Tables = resolveEffectiveAssignedTableIds({
    userId: "w3",
    allAssignments,
    clockedInWaiterIds: ["w1", "w3"],
  });

  assert.deepEqual(w1Tables.sort(), ["t1", "t2"]);
  assert.deepEqual(w3Tables.sort(), ["t3"]);

  assert.deepEqual(
    resolveEffectiveAssignedTableIds({
      userId: "w2",
      allAssignments,
      clockedInWaiterIds: [],
    }),
    ["t2", "t3"]
  );
});
