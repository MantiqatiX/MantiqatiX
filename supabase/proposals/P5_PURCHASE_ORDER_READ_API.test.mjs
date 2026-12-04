// Final P5 source-contract suite; database integration is a separate release gate.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const [sql, listEdge, detailEdge] = await Promise.all([
  read("supabase/proposals/P5_PURCHASE_ORDER_READ_API.sql"),
  read("supabase/functions/erp-purchase-orders/index.ts"),
  read("supabase/functions/erp-purchase-order-detail/index.ts"),
]);
const body = (name) => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  const end = sql.indexOf("$function$;", start);
  assert.ok(start >= 0 && end > start, `${name} exists`);
  return sql.slice(start, end + "$function$;".length);
};
const list = body("list_purchase_orders_backend"), detail = body("get_purchase_order_detail_backend");

test("purchase-order list is authenticated and validates pagination", () => {
  assert.match(list, /auth\.uid\(\)/);
  assert.match(list, /p_limit NOT BETWEEN 1 AND 100/);
  assert.match(list, /p_offset NOT BETWEEN 0 AND 100000/);
  assert.match(list, /SECURITY DEFINER/);
  assert.match(list, /SET search_path TO ''/);
});

test("purchase-order list is scoped by active business and branch membership", () => {
  assert.match(list, /b\.tenant_id = p_tenant_id/);
  assert.match(list, /m\.user_id = v_user/);
  assert.match(list, /m\.tenant_id = p_tenant_id/);
  assert.match(list, /m\.business_id = p_business_id/);
  assert.match(list, /m\.branch_id IS NOT DISTINCT FROM p_branch_id/);
  assert.match(list, /po\.branch_id IS NOT DISTINCT FROM p_branch_id/);
  assert.match(list, /PURCHASE_ORDER_READ_FORBIDDEN/);
});

test("purchase-order list is paginated and returns total count", () => {
  assert.match(list, /SELECT count\(\*\) INTO v_total/);
  assert.match(list, /LIMIT p_limit OFFSET p_offset/);
  assert.match(list, /'total', v_total/);
});

test("purchase-order detail checks exact PO tenant/business and membership branch", () => {
  assert.match(detail, /po\.id = p_purchase_order_id/);
  assert.match(detail, /po\.tenant_id = p_tenant_id/);
  assert.match(detail, /po\.business_id = p_business_id/);
  assert.match(detail, /m\.user_id = v_user/);
  assert.match(detail, /m\.branch_id IS NOT DISTINCT FROM v_po\.branch_id/);
});

test("purchase-order detail returns header, line items, and receipt history", () => {
  assert.match(detail, /FROM public\.erp_purchase_order_items poi/);
  assert.match(detail, /FROM public\.erp_purchase_receipts r/);
  assert.match(detail, /'order', to_jsonb\(v_po\), 'items', v_items, 'receipts', v_receipts, 'events', v_events/);
});

test("read RPCs are granted only to authenticated callers", () => {
  assert.match(sql, /FROM PUBLIC, anon, service_role/);
  assert.match(sql, /TO authenticated/);
});

test("read Edge Functions verify JWT and call scoped RPCs without service-role credentials", () => {
  assert.match(listEdge, /client\.auth\.getUser\(\)/);
  assert.match(listEdge, /client\.rpc\("list_purchase_orders_backend"/);
  assert.match(detailEdge, /client\.auth\.getUser\(\)/);
  assert.match(detailEdge, /client\.rpc\("get_purchase_order_detail_backend"/);
  for (const edge of [listEdge, detailEdge]) assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
});
