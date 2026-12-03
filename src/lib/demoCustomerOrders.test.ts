import test from "node:test";
import assert from "node:assert/strict";
import { mapDemoCustomerOrders } from "./demoCustomerOrders";

const orderId = "44444444-4444-4444-8444-444444444444";

test("maps only safe order summary fields and status history", () => {
  const result = mapDemoCustomerOrders([{
    id: orderId,
    status: "PROCESSING",
    total_amount: "210.50",
    currency: "EGP",
    items_json: [{ catalogItemId: "x", quantity: 2 }, { catalogItemId: "y", quantity: 1 }],
    created_at: "2026-12-03T00:00:00.000Z",
    updated_at: "2026-12-03T00:10:00.000Z",
    customer_phone: "should-not-be-exposed",
    delivery_address: "should-not-be-exposed",
  }], [{
    order_id: orderId,
    new_status: "PROCESSING",
    reason: "تم تجهيز الطلب",
    created_at: "2026-12-03T00:10:00.000Z",
  }]);

  assert.deepEqual(result, [{
    id: orderId,
    status: "PROCESSING",
    totalAmount: 210.5,
    currency: "EGP",
    itemCount: 3,
    createdAt: "2026-12-03T00:00:00.000Z",
    updatedAt: "2026-12-03T00:10:00.000Z",
    history: [{
      status: "PROCESSING",
      reason: "تم تجهيز الطلب",
      createdAt: "2026-12-03T00:10:00.000Z",
    }],
  }]);
  assert.equal("customerPhone" in result[0], false);
  assert.equal("deliveryAddress" in result[0], false);
});

test("rejects malformed rows and caps invalid quantities", () => {
  const result = mapDemoCustomerOrders([
    { id: orderId, status: "PENDING", total_amount: "NaN", currency: "EGP", created_at: "bad", updated_at: "bad" },
    {
      id: orderId, status: "PENDING", total_amount: "0", currency: "EGP",
      items_json: [{ quantity: 0 }, { quantity: 2000 }, { quantity: 2.5 }],
      created_at: "2026-12-03T00:00:00.000Z", updated_at: "2026-12-03T00:00:00.000Z",
    },
  ], []);
  assert.equal(result.length, 1);
  assert.equal(result[0].itemCount, 3);
});

test("ignores history for unknown orders and malformed events", () => {
  const result = mapDemoCustomerOrders([{
    id: orderId, status: "PENDING", total_amount: 1, currency: "EGP",
    items_json: [], created_at: "2026-12-03T00:00:00.000Z", updated_at: "2026-12-03T00:00:00.000Z",
  }], [
    { order_id: "other", new_status: "CANCELLED", created_at: "2026-12-03T00:00:00.000Z" },
    { order_id: orderId, new_status: "x".repeat(100), created_at: "invalid" },
  ]);
  assert.deepEqual(result[0].history, []);
});
