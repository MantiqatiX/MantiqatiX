import { test } from "node:test";
import assert from "node:assert/strict";
import {
  findCurrentPublicDemoPrice,
  isPublicDemoPurchaseItem,
} from "../../supabase/functions/demo-public-catalog/guards.ts";

const tenantId = "MNTY-PLATFORM";
const businessId = "11111111-1111-4111-8111-111111111111";
const branchId = "22222222-2222-4222-8222-222222222222";
const item = {
  id: "33333333-3333-4333-8333-333333333333",
  tenant_id: tenantId,
  business_id: businessId,
  branch_id: branchId,
  status: "ACTIVE",
  metadata: {
    environment: "DEMO",
    synthetic_only: true,
    catalog_public: { is_available: true, show_price: true },
  },
};

test("public demo purchase catalogue includes only explicitly available, priced items", () => {
  assert.equal(isPublicDemoPurchaseItem(item, { tenantId, businessId, branchId }), true);
  assert.equal(isPublicDemoPurchaseItem({ ...item, metadata: { ...item.metadata, catalog_public: { is_available: true, show_price: false } } }, { tenantId, businessId, branchId }), false);
  assert.equal(isPublicDemoPurchaseItem({ ...item, metadata: { ...item.metadata, catalog_public: { is_available: false, show_price: true } } }, { tenantId, businessId, branchId }), false);
  assert.equal(isPublicDemoPurchaseItem({ ...item, branch_id: "other" }, { tenantId, businessId, branchId }), false);
});

test("selects current branch price before global price and rejects expired/future prices", () => {
  const now = "2026-12-02T10:00:00.000Z";
  const prices = [
    { catalog_item_id: item.id, branch_id: null, status: "ACTIVE", version: 1, unit_price: 70, effective_from: "2026-01-01T00:00:00.000Z", effective_to: null },
    { catalog_item_id: item.id, branch_id: branchId, status: "ACTIVE", version: 1, unit_price: 85, effective_from: "2026-01-01T00:00:00.000Z", effective_to: null },
    { catalog_item_id: item.id, branch_id: branchId, status: "ACTIVE", version: 9, unit_price: 99, effective_from: "2027-01-01T00:00:00.000Z", effective_to: null },
    { catalog_item_id: item.id, branch_id: branchId, status: "ACTIVE", version: 10, unit_price: 1, effective_from: "2026-01-01T00:00:00.000Z", effective_to: "2026-12-01T00:00:00.000Z" },
  ];
  const selected = findCurrentPublicDemoPrice(prices, item.id, branchId, now);
  assert.equal(selected?.unit_price, 85);
});

test("returns no price when no currently effective active branch/global price exists", () => {
  assert.equal(findCurrentPublicDemoPrice([], item.id, branchId, "2026-12-02T10:00:00.000Z"), null);
});
