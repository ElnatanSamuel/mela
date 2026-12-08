import test from "node:test";
import assert from "node:assert/strict";
import {
  canManageHotelResources,
  sanitizeMenuItemInput,
} from "../src/lib/menu-table-validation.ts";

test("canManageHotelResources allows owner, manager, platform_admin and rejects waiter", () => {
  assert.equal(canManageHotelResources("owner"), true);
  assert.equal(canManageHotelResources("manager"), true);
  assert.equal(canManageHotelResources("platform_admin"), true);
  assert.equal(canManageHotelResources("waiter"), false);
  assert.equal(canManageHotelResources(null), false);
});

test("sanitizeMenuItemInput strips disallowed fields and validates required fields on create", () => {
  const res = sanitizeMenuItemInput(
    {
      id: "spoofed-id",
      hotelId: "spoofed-hotel",
      name: "  Doro Wat ",
      price: "250.5",
      categoryId: "cat-1",
      estimatedPrepTime: "20",
    },
    { partial: false },
  );
  assert.equal(res.error, undefined);
  assert.deepEqual(res.data, {
    name: "Doro Wat",
    price: "250.50",
    categoryId: "cat-1",
    estimatedPrepTime: 20,
  });
});

test("sanitizeMenuItemInput rejects negative price and empty name", () => {
  assert.ok(
    sanitizeMenuItemInput({ name: "   ", price: 10, categoryId: "c1" }, { partial: false }).error,
  );
  assert.ok(
    sanitizeMenuItemInput({ name: "Tea", price: -5, categoryId: "c1" }, { partial: false }).error,
  );
  assert.ok(
    sanitizeMenuItemInput({ estimatedPrepTime: -1 }, { partial: true }).error,
  );
});
