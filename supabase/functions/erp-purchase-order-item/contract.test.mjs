import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const [sql, headerSql, addEdge, receiveEdge, createEdge, statusEdge] = await Promise.all([
  read("supabase/proposals/P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql"),
  read("supabase/proposals/P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql"),
  read("supabase/functions/erp-purchase-order-item/index.ts"),
  read("supabase/functions/erp-purchase-receive/index.ts"),
  read("supabase/functions/erp-purchase-order-create/index.ts"),
  read("supabase/functions/erp-purchase-order-status/index.ts"),
]);
const functionBody = (source, name) => {
  const start = source.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  const end = source.indexOf("$function$;", start);
  assert.ok(start >= 0 && end > start, `${name} must exist`);
  return source.slice(start, end + "$function$;".length);
};
const createBody = functionBody(headerSql, "create_purchase_order_backend");
const statusBody = functionBody(headerSql, "update_purchase_order_status_backend");
const addBody = functionBody(sql, "add_purchase_order_item_backend");
const receiveBody = functionBody(sql, "receive_purchase_order_item_backend");

test("purchase order lines are additive and keep immutable source snapshots", () => {
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.erp_purchase_order_items/);
  assert.match(sql, /product_name_snapshot text NOT NULL/);
  assert.match(sql, /sku_snapshot character varying/);
  assert.match(sql, /ordered_quantity numeric NOT NULL/);
  assert.match(sql, /received_quantity numeric NOT NULL DEFAULT 0/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS purchase_order_item_id/);
});

test("purchase order lines enforce tenant, business, PO and catalog relationships", () => {
  assert.match(sql, /tenant_id character varying NOT NULL REFERENCES public\.tenants/);
  assert.match(sql, /business_id uuid NOT NULL REFERENCES public\.businesses/);
  assert.match(sql, /purchase_order_id character varying NOT NULL REFERENCES public\.erp_purchase_orders/);
  assert.match(sql, /product_id uuid NOT NULL REFERENCES public\.catalog_items/);
  assert.match(sql, /UNIQUE \(purchase_order_id, line_number\)/);
});

test("purchase order line table is forced behind RLS and not directly exposed", () => {
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /FORCE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.erp_purchase_order_items FROM PUBLIC, anon, authenticated, service_role/);
});

test("line creation is authenticated, SECURITY DEFINER and empty-search-path", () => {
  assert.match(addBody, /auth\.uid\(\)/);
  assert.match(addBody, /SECURITY DEFINER/);
  assert.match(addBody, /SET search_path TO ''/);
});

test("line creation binds actor to exact tenant, business, branch and management role", () => {
  assert.match(addBody, /m\.user_id = v_user/);
  assert.match(addBody, /m\.tenant_id = p_tenant_id/);
  assert.match(addBody, /m\.business_id = p_business_id/);
  assert.match(addBody, /m\.branch_id IS NOT DISTINCT FROM v_po\.branch_id/);
  assert.match(addBody, /PURCHASE_ORDER_MANAGEMENT_ROLE_REQUIRED/);
});

test("line creation only accepts draft purchase orders and active in-scope products", () => {
  assert.match(addBody, /v_po\.status <> 'DRAFT'/);
  assert.match(addBody, /ci\.tenant_id = p_tenant_id/);
  assert.match(addBody, /ci\.business_id = p_business_id/);
  assert.match(addBody, /ci\.status = 'ACTIVE'/);
  assert.match(addBody, /ci\.branch_id IS NULL OR ci\.branch_id = v_po\.branch_id/);
});

test("line creation is retry-safe by purchase-order line number and compares payload", () => {
  assert.match(addBody, /ON CONFLICT \(purchase_order_id, line_number\) DO NOTHING/);
  assert.match(addBody, /PURCHASE_ORDER_LINE_NUMBER_IN_USE/);
  assert.match(addBody, /v_existing\.ordered_quantity <> p_ordered_quantity/);
  assert.match(addBody, /'idempotent', NOT v_inserted/);
  assert.match(addBody, /SELECT poi\.\* INTO v_existing[\s\S]*?IF v_po\.status <> 'DRAFT'/);
});

test("purchase-order header total is derived from persisted line quantities and unit costs", () => {
  assert.match(addBody, /sum\(poi\.ordered_quantity \* poi\.unit_cost\)/);
  assert.match(addBody, /v_po\.tax_amount - v_po\.discount_amount/);
  assert.match(addBody, /SET total_amount = v_total/);
});

test("line creation rejects non-finite and out-of-range numeric values", () => {
  assert.match(addBody, /p_ordered_quantity::text IN \('NaN', 'Infinity', '-Infinity'\)/);
  assert.match(addBody, /p_unit_cost::text IN \('NaN', 'Infinity', '-Infinity'\)/);
  assert.match(addBody, /p_ordered_quantity > 1000000000/);
  assert.match(addBody, /p_unit_cost > 1000000000000/);
});

test("receiving is authenticated, SECURITY DEFINER and empty-search-path", () => {
  assert.match(receiveBody, /auth\.uid\(\)/);
  assert.match(receiveBody, /SECURITY DEFINER/);
  assert.match(receiveBody, /SET search_path TO ''/);
});

test("receiving binds PO, warehouse, membership, item and product to one tenant/business/branch", () => {
  assert.match(receiveBody, /po\.tenant_id = p_tenant_id/);
  assert.match(receiveBody, /po\.business_id = p_business_id/);
  assert.match(receiveBody, /w\.tenant_id = p_tenant_id/);
  assert.match(receiveBody, /w\.business_id = p_business_id/);
  assert.match(receiveBody, /m\.user_id = v_user/);
  assert.match(receiveBody, /m\.branch_id IS NOT DISTINCT FROM v_branch/);
  assert.match(receiveBody, /w\.branch_id IS NOT DISTINCT FROM v_po\.branch_id/);
  assert.match(receiveBody, /poi\.purchase_order_id = p_purchase_order_id/);
  assert.match(receiveBody, /poi\.product_id = p_product_id/);
});

test("receiving only accepts approved or posted purchase orders", () => {
  assert.match(receiveBody, /v_po\.status NOT IN \('APPROVED', 'POSTED'\)/);
  assert.match(receiveBody, /PURCHASE_ORDER_NOT_APPROVED/);
});

test("receiving locks the PO and item row before the quantity check", () => {
  assert.match(receiveBody, /FROM public\.erp_purchase_orders po[\s\S]*?FOR UPDATE/);
  assert.match(receiveBody, /FROM public\.erp_purchase_order_items poi[\s\S]*?FOR UPDATE/);
  assert.match(receiveBody, /received_quantity \+ p_received_quantity <= ordered_quantity/);
  assert.match(receiveBody, /PURCHASE_ORDER_OVER_RECEIVED/);
});

test("receipt number idempotency precedes stock mutation and detects conflicting retries", () => {
  const receipt = receiveBody.indexOf("INSERT INTO public.erp_purchase_receipts");
  const stock = receiveBody.indexOf("INSERT INTO public.stock_balances");
  assert.ok(receipt >= 0 && stock > receipt);
  assert.match(receiveBody, /ON CONFLICT \(business_id, receipt_number\) DO NOTHING/);
  assert.match(receiveBody, /RECEIPT_NUMBER_IN_USE/);
  assert.match(receiveBody, /purchase_order_item_id IS DISTINCT FROM p_purchase_order_item_id/);
});

test("receiving derives unit cost from the approved PO line, not caller input", () => {
  assert.match(receiveBody, /v_item\.unit_cost/);
  assert.doesNotMatch(receiveBody, /p_unit_cost/);
});

test("stock, receipt, line received quantity and inventory transaction share one RPC transaction", () => {
  assert.match(receiveBody, /UPDATE public\.erp_purchase_order_items/);
  assert.match(receiveBody, /INSERT INTO public\.stock_balances/);
  assert.match(receiveBody, /INSERT INTO public\.inventory_transactions/);
  assert.match(receiveBody, /RETURNING \* INTO v_transaction/);
});

test("both receiving RPCs are executable only by authenticated and never service_role or anon", () => {
  assert.match(sql, /FROM PUBLIC, anon, service_role;[\s\S]*?TO authenticated;/);
});

test("line Edge Function validates JWT and calls the single backend RPC", () => {
  assert.match(addEdge, /userClient\.auth\.getUser\(\)/);
  assert.match(addEdge, /userClient\.rpc\("add_purchase_order_item_backend"/);
  assert.doesNotMatch(addEdge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(addEdge, /\.from\("erp_purchase_order_items"\)/);
});

test("receipt Edge Function validates JWT and calls the item-aware RPC", () => {
  assert.match(receiveEdge, /userClient\.auth\.getUser\(\)/);
  assert.match(receiveEdge, /userClient\.rpc\("receive_purchase_order_item_backend"/);
  assert.doesNotMatch(receiveEdge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(receiveEdge, /\.from\("stock_balances"\)/);
  assert.doesNotMatch(receiveEdge, /\.from\("erp_purchase_receipts"\)/);
  assert.doesNotMatch(receiveEdge, /\.from\("inventory_transactions"\)/);
});

test("PO creation ignores client total and starts with a zero derived total", () => {
  assert.match(createBody, /p_total_amount numeric/);
  assert.match(createBody, /total_amount, tax_amount, discount_amount, status/);
  assert.match(createBody, /0, p_tax_amount, p_discount_amount, 'DRAFT'/);
  assert.match(createBody, /SECURITY DEFINER/);
  assert.match(createBody, /SET search_path TO ''/);
});

test("PO creation is scoped to active business, branch, and manager membership", () => {
  assert.match(createBody, /b\.tenant_id = p_tenant_id AND b\.status = 'ACTIVE'/);
  assert.match(createBody, /br\.tenant_id = p_tenant_id/);
  assert.match(createBody, /m\.user_id = v_user/);
  assert.match(createBody, /m\.tenant_id = p_tenant_id/);
  assert.match(createBody, /m\.business_id = p_business_id/);
  assert.match(createBody, /PURCHASE_ORDER_ROLE_REQUIRED/);
});

test("PO creation verifies idempotent replay and prevents order-number collision", () => {
  assert.match(createBody, /PURCHASE_ORDER_IDEMPOTENCY_CONFLICT/);
  assert.match(createBody, /PURCHASE_ORDER_NUMBER_IN_USE/);
  assert.match(createBody, /'idempotent', true/);
});

test("PO status submission and approval require persisted lines and recompute total", () => {
  assert.match(statusBody, /PURCHASE_ORDER_LINES_REQUIRED/);
  assert.match(statusBody, /sum\(poi\.ordered_quantity \* poi\.unit_cost\)/);
  assert.match(statusBody, /SET total_amount = v_total, status = v_next_status/);
  assert.match(statusBody, /ELSIF v_target = 'APPROVED'[\s\S]*?PURCHASE_ORDER_LINES_REQUIRED/);
});

test("PO approval is limited to owner/business-owner/admin roles", () => {
  assert.match(statusBody, /upper\(v_role\) IN \('OWNER','BUSINESS_OWNER','ADMIN'\)/);
  assert.match(statusBody, /INVALID_STATUS_TRANSITION/);
});

test("PO create and status Edge Functions verify JWT and call scoped RPCs", () => {
  assert.match(createEdge, /client\.auth\.getUser\(\)/);
  assert.match(createEdge, /client\.rpc\("create_purchase_order_backend"/);
  assert.match(statusEdge, /client\.auth\.getUser\(\)/);
  assert.match(statusEdge, /client\.rpc\("update_purchase_order_status_backend"/);
  for (const edge of [createEdge, statusEdge]) assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
});
