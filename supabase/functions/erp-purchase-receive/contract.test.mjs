import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile(new URL("./index.ts", import.meta.url), "utf8");
const proposal = await readFile(new URL("../../proposals/P5_PURCHASE_RECEIPT_ATOMICITY.sql", import.meta.url), "utf8");
const start = proposal.indexOf("CREATE OR REPLACE FUNCTION public.receive_purchase_stock_backend(");
const end = proposal.indexOf("$function$;", start);
assert.ok(start >= 0 && end > start, "atomic receipt function must be present");
const body = proposal.slice(start, end + "$function$;".length);

test("RPC is SECURITY DEFINER with an empty search_path", () => {
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /auth\.uid\(\)/);
});

test("authorization binds actor to tenant, business, and warehouse branch", () => {
  assert.match(body, /m\.user_id = v_user/);
  assert.match(body, /m\.tenant_id = p_tenant_id/);
  assert.match(body, /m\.business_id = p_business_id/);
  assert.match(body, /m\.branch_id IS NULL OR m\.branch_id = v_branch/);
  assert.match(body, /PURCHASE_RECEIVING_ROLE_REQUIRED/);
});

test("receipt requires an approved purchase order in the same tenant, business and branch", () => {
  assert.match(body, /po\.tenant_id = p_tenant_id/);
  assert.match(body, /po\.business_id = p_business_id/);
  assert.match(body, /po\.branch_id IS NULL OR po\.branch_id = v_branch/);
  assert.match(body, /status NOT IN \('APPROVED', 'POSTED'\)/);
  assert.match(body, /PURCHASE_ORDER_NOT_APPROVED/);
});

test("receipt idempotency is protected by the database unique key before stock changes", () => {
  const receiptInsert = body.indexOf("INSERT INTO public.erp_purchase_receipts");
  const stockInsert = body.indexOf("INSERT INTO public.stock_balances");
  assert.ok(receiptInsert >= 0 && stockInsert > receiptInsert);
  assert.match(body, /ON CONFLICT \(business_id, receipt_number\) DO NOTHING/);
  assert.match(body, /RECEIPT_NUMBER_IN_USE/);
  assert.match(body, /v_existing\.received_quantity <> p_received_quantity/);
});

test("stock balance is incremented atomically under the warehouse/product unique key", () => {
  assert.match(body, /ON CONFLICT \(warehouse_id, product_id\)/);
  assert.match(body, /quantity_on_hand = public\.stock_balances\.quantity_on_hand \+ EXCLUDED\.quantity_on_hand/);
  assert.match(body, /STOCK_BALANCE_SCOPE_MISMATCH/);
});

test("inventory transaction is committed in the same database function", () => {
  assert.match(body, /INSERT INTO public\.inventory_transactions/);
  assert.match(body, /RETURNING \* INTO v_transaction/);
  assert.match(body, /to_jsonb\(v_transaction\)/);
});

test("only authenticated users may execute the actor-bound RPC", () => {
  assert.match(proposal, /FROM PUBLIC, anon, service_role/);
  assert.match(proposal, /TO authenticated/);
});

test("Edge Function uses the caller JWT and one RPC; it does not mutate inventory tables directly", () => {
  assert.match(edge, /userClient\.auth\.getUser\(\)/);
  assert.match(edge, /userClient\.rpc\("receive_purchase_stock_backend"/);
  assert.doesNotMatch(edge, /\.from\("stock_balances"\)/);
  assert.doesNotMatch(edge, /\.from\("erp_purchase_receipts"\)/);
  assert.doesNotMatch(edge, /\.from\("inventory_transactions"\)/);
});

test("Edge Function validates positive quantities and non-negative unit costs", () => {
  assert.match(edge, /Number\.isFinite\(receivedQuantity\).*receivedQuantity <= 0/);
  assert.match(edge, /Number\.isFinite\(unitCost\).*unitCost < 0/);
});

test("SQL rejects non-finite and out-of-range numeric values", () => {
  assert.match(body, /p_received_quantity::text IN \('NaN', 'Infinity', '-Infinity'\)/);
  assert.match(body, /p_unit_cost::text IN \('NaN', 'Infinity', '-Infinity'\)/);
  assert.match(body, /p_received_quantity > 1000000000/);
  assert.match(body, /p_unit_cost > 1000000000000/);
});

test("product must belong to the selected warehouse branch or be business-wide", () => {
  assert.match(body, /ci\.branch_id IS NULL OR ci\.branch_id::text = v_branch/);
});

test("Edge Function validates UUID identifiers and bounded receipt input", () => {
  assert.match(edge, /uuidPattern\.test\(businessId\)/);
  assert.match(edge, /uuidPattern\.test\(productId\)/);
  assert.match(edge, /receivedQuantity > 1_000_000_000/);
});
