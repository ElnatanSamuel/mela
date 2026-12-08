import test from "node:test";
import assert from "node:assert/strict";
import {
  checkPinRateLimit,
  recordPinFailure,
  clearPinFailures,
  getClientIp,
} from "../src/lib/rate-limit.ts";
import {
  signKitchenSession,
  getKitchenSession,
} from "../src/lib/kitchen-auth.ts";

test("PIN rate limiter blocks after 5 failures and resets on clear", () => {
  const key = `test-rate-${Date.now()}`;
  assert.equal(checkPinRateLimit(key), true);

  for (let i = 0; i < 4; i++) {
    recordPinFailure(key);
    assert.equal(checkPinRateLimit(key), true);
  }

  recordPinFailure(key);
  assert.equal(checkPinRateLimit(key), false);

  clearPinFailures(key);
  assert.equal(checkPinRateLimit(key), true);
});

test("getClientIp extracts first x-forwarded-for address", () => {
  const req = new Request("http://localhost", {
    headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
  });
  assert.equal(getClientIp(req), "203.0.113.10");
});

test("getKitchenSession accepts clock kiosk session cookie and rejects missing cookie", async () => {
  process.env.JWT_SECRET = "test-secret-key-for-unit-tests-only-1234";
  const token = await signKitchenSession({
    hotelId: "hotel-clock-1",
    hotelName: "Clock Hotel",
    staffName: "Clock Kiosk",
    role: "clock",
  });

  const authedReq = new Request("http://localhost/api/staff/clock-by-name", {
    headers: { cookie: `kitchen-session=${token}` },
  });
  const session = await getKitchenSession(authedReq);
  assert.equal(session?.hotelId, "hotel-clock-1");
  assert.equal(session?.role, "clock");

  const unauthedReq = new Request("http://localhost/api/staff/clock-by-name");
  assert.equal(await getKitchenSession(unauthedReq), null);
});
