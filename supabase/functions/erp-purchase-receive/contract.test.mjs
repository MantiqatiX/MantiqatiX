import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile(new URL("./index.ts", import.meta.url), "utf8");
const proposal = await readFile(new URL("../../proposals/P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql", import.meta.url), "utf8");
const start = proposal.indexOf("CREATE OR REPLACE FUNCTION public.receive_purchase_order_item_backend(");
const end = proposal.indexOf("$function$;", start);
assert.ok(start >= 0 && end > start, "line-bound atomic receipt function must be present");
const body = proposal.slice(start, end + "$function$;".length);

test("receiving RPC is SECURITY DEFINER with empty search_path and verified actor", () => {
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /auth\.uid\(\)/);
});

test("receiving binds active business, PO, warehouse, membership, line and product", () => {
  assert.match(body, /b\.tenant_id = p_tenant_id AND b\.status = 'ACTIVE'/);
  assert.match(body, /po\.tenant_id = p_tenant_id/);
  assert.match(body, /po\.business_id = p_business_id/);
  assert.match(body, /w\.tenant_id = p_tenant_id/);
  assert.match(body, /w\.business_id = p_business_id/);
  assert.match(body, /m\.user_id = v_user/);
  assert.match(body, /m\.branch_id IS NOT DISTINCT FROM v_branch/);
  assert.match(body, /w\.branch_id IS NOT DISTINCT FROM v_po\.branch_id/);
  assert.match(body, /poi\.purchase_order_id = p_purchase_order_id/);
  assert.match(body, /poi\.product_id = p_product_id/);
});

test("receiving only accepts approved or posted purchase orders", () => {
  assert.match(body, /v_po\.status NOT IN \('APPROVED', 'POSTED'\)/);
  assert.match(body, /PURCHASE_ORDER_NOT_APPROVED/);
});

test("purchase order and line are row-locked before received quantity is checked", () => {
  assert.match(body, /FROM public\.erp_purchase_orders po[\s\S]*?FOR UPDATE/);
  assert.match(body, /FROM public\.erp_purchase_order_items poi[\s\S]*?FOR UPDATE/);
  assert.match(body, /received_quantity \+ p_received_quantity <= ordered_quantity/);
  assert.match(body, /PURCHASE_ORDER_OVER_RECEIVED/);
});

test("receipt idempotency precedes stock mutation and detects conflicting retries", () => {
  const receiptInsert = body.indexOf("INSERT INTO public.erp_purchase_receipts");
  const stockInsert = body.indexOf("INSERT INTO public.stock_balances");
  assert.ok(receiptInsert >= 0 && stockInsert > receiptInsert);
  assert.match(body, /ON CONFLICT \(business_id, receipt_number\) DO NOTHING/);
  assert.match(body, /RECEIPT_NUMBER_IN_USE/);
  assert.match(body, /purchase_order_item_id IS DISTINCT FROM p_purchase_order_item_id/);
});

test("receipt cost is read from the purchase-order line, not caller input", () => {
  assert.match(body, /v_item\.unit_cost/);
  assert.doesNotMatch(body, /p_unit_cost/);
});

test("stock balance and inventory transaction are written inside the same RPC", () => {
  assert.match(body, /INSERT INTO public\.stock_balances/);
  assert.match(body, /ON CONFLICT \(warehouse_id, product_id\)/);
  assert.match(body, /INSERT INTO public\.inventory_transactions/);
  assert.match(body, /RETURNING \* INTO v_transaction/);
});

test("RPC execution is revoked from public, anon and service_role and granted to authenticated", () => {
  assert.match(proposal, /receive_purchase_order_item_backend[\s\S]*?FROM PUBLIC, anon, service_role/);
  assert.match(proposal, /receive_purchase_order_item_backend[\s\S]*?TO authenticated/);
});

test("Edge Function verifies caller JWT and uses only the new line-bound RPC", () => {
  assert.match(edge, /userClient\.auth\.getUser\(\)/);
  assert.match(edge, /userClient\.rpc\("receive_purchase_order_item_backend"/);
  assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(edge, /\.from\("stock_balances"\)/);
  assert.doesNotMatch(edge, /\.from\("erp_purchase_receipts"\)/);
  assert.doesNotMatch(edge, /\.from\("inventory_transactions"\)/);
});

test("Edge Function does not accept caller-supplied unit cost", () => {
  assert.doesNotMatch(edge, /unit_cost|unitCost/);
});