// Source-level contract checks only; database integration is required before release.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const [sql, createEdge, statusEdge] = await Promise.all([
  read("supabase/proposals/P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql"),
  read("supabase/functions/erp-purchase-order-create/index.ts"),
  read("supabase/functions/erp-purchase-order-status/index.ts"),
]);
const body = (name) => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  const end = sql.indexOf("$function$;", start);
  assert.ok(start >= 0 && end > start, `${name} exists`);
  return sql.slice(start, end + "$function$;".length);
};
const create = body("create_purchase_order_backend");
const status = body("update_purchase_order_status_backend");

test("PO create ignores client total and inserts a zero-total DRAFT", () => {
  assert.match(create, /p_total_amount numeric/);
  assert.match(create, /0, p_tax_amount, p_discount_amount, 'DRAFT'/);
  assert.match(create, /SECURITY DEFINER/);
  assert.match(create, /SET search_path TO ''/);
});

test("PO create validates active business, branch, and actor membership scope", () => {
  assert.match(create, /b\.tenant_id = p_tenant_id AND b\.status = 'ACTIVE'/);
  assert.match(create, /br\.tenant_id = p_tenant_id/);
  assert.match(create, /m\.user_id = v_user/);
  assert.match(create, /m\.tenant_id = p_tenant_id/);
  assert.match(create, /m\.business_id = p_business_id/);
  assert.match(create, /m\.branch_id IS NOT DISTINCT FROM p_branch_id/);
  assert.match(create, /PURCHASE_ORDER_ROLE_REQUIRED/);
});

test("PO create supports idempotent replay and detects unique order-number races", () => {
  assert.match(create, /PURCHASE_ORDER_IDEMPOTENCY_CONFLICT/);
  assert.match(create, /PURCHASE_ORDER_NUMBER_IN_USE/);
  assert.match(create, /EXCEPTION WHEN unique_violation/);
});

test("PO submit locks the header and requires persisted lines", () => {
  assert.match(status, /FROM public\.erp_purchase_orders po[\s\S]*?FOR UPDATE/);
  assert.match(status, /PURCHASE_ORDER_LINES_REQUIRED/);
  assert.match(status, /m\.branch_id IS NOT DISTINCT FROM v_po\.branch_id/);
  assert.match(status, /sum\(poi\.ordered_quantity \* poi\.unit_cost\)/);
});

test("PO submit and approval recalculate the total on the server", () => {
  assert.match(status, /SET total_amount = v_total, status = v_next_status/);
  assert.match(status, /v_total := round\(v_subtotal \+ v_po\.tax_amount - v_po\.discount_amount, 2\)/);
});

test("approval is restricted to owner, business-owner, and admin roles", () => {
  assert.match(status, /upper\(v_role\) IN \('OWNER','BUSINESS_OWNER','ADMIN'\)/);
  assert.match(status, /INVALID_STATUS_TRANSITION/);
});

test("header RPCs are granted to authenticated and revoked from public/anon/service_role", () => {
  assert.match(sql, /FROM PUBLIC, anon, service_role/);
  assert.match(sql, /TO authenticated/);
});

test("header Edge Functions verify the caller JWT and call only the intended RPC", () => {
  assert.match(createEdge, /client\.auth\.getUser\(\)/);
  assert.match(createEdge, /client\.rpc\("create_purchase_order_backend"/);
  assert.match(statusEdge, /client\.auth\.getUser\(\)/);
  assert.match(statusEdge, /client\.rpc\("update_purchase_order_status_backend"/);
  for (const edge of [createEdge, statusEdge]) assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
});

// Push-triggered CI verifies this source contract alongside Deno type checks.

// Consolidated PR head; CI should run against main before merge.
