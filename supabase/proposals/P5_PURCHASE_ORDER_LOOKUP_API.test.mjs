import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const root = new URL("./", import.meta.url);
const [sql, edge, ui] = await Promise.all([
  readFile(new URL("P5_PURCHASE_ORDER_LOOKUP_API.sql", root), "utf8"),
  readFile(new URL("../functions/erp-purchase-order-lookups/index.ts", root), "utf8"),
  readFile(new URL("../../src/components/merchant/PurchaseOrdersWorkspace.tsx", root), "utf8"),
]);
const functionStart = sql.indexOf("CREATE OR REPLACE FUNCTION public.list_purchase_order_lookups_backend(");
const functionEnd = sql.indexOf("$function$;", functionStart);
const body = sql.slice(functionStart, functionEnd + 11);

test("lookup RPC is SECURITY DEFINER with an empty search_path", () => {
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /auth\.uid\(\)/);
});
test("lookup RPC validates active business, branch and exact active membership", () => {
  assert.match(body, /b\.tenant_id = p_tenant_id AND b\.status = 'ACTIVE'/);
  assert.match(body, /br\.business_id = p_business_id AND br\.status = 'ACTIVE'/);
  assert.match(body, /m\.business_id = p_business_id/);
  assert.match(body, /m\.branch_id IS NOT DISTINCT FROM p_branch_id/);
  assert.match(body, /ci\.branch_id IS NULL OR ci\.branch_id = p_branch_id/);
  assert.match(body, /wh\.branch_id IS NULL OR wh\.branch_id = p_branch_id/);
});
test("lookup rows are constrained to tenant, business, branch and active status", () => {
  assert.match(body, /ci\.tenant_id = p_tenant_id/);
  assert.match(body, /ci\.business_id = p_business_id/);
  assert.match(body, /ci\.status = 'ACTIVE'/);
  assert.match(body, /wh\.tenant_id = p_tenant_id/);
  assert.match(body, /wh\.business_id = p_business_id/);
  assert.match(body, /wh\.status = 'ACTIVE'/);
  assert.match(body, /LIMIT 300/);
  assert.match(body, /LIMIT 100/);
});
test("lookup RPC is executable only by authenticated callers", () => {
  assert.match(sql, /FROM PUBLIC, anon, service_role/);
  assert.match(sql, /TO authenticated/);
});
test("lookup Edge Function verifies caller JWT and does not use service-role credentials", () => {
  assert.match(edge, /client\.auth\.getUser\(\)/);
  assert.match(edge, /client\.rpc\("list_purchase_order_lookups_backend"/);
  assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
});
test("workspace resolves lookups through Edge Function rather than direct catalog/warehouse selects", () => {
  assert.match(ui, /erp-purchase-order-lookups/);
  assert.doesNotMatch(ui, /\.from\(['"](catalog_items|warehouses)['"]\)/);
});
test("lookup RPC returns bounded, display-only catalog and warehouse projections", () => {
  assert.match(body, /'products', v_products/);
  assert.match(body, /'warehouses', v_warehouses/);
  assert.match(body, /'name_ar', i\.name_ar/);
  assert.match(body, /'name', w\.name/);
});
