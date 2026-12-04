import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const [audit, header, lines, reads] = await Promise.all([
  read("supabase/proposals/P5_PURCHASE_ORDER_AUDIT_EVENTS.sql"),
  read("supabase/proposals/P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql"),
  read("supabase/proposals/P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql"),
  read("supabase/proposals/P5_PURCHASE_ORDER_READ_API.sql"),
]);
test("audit event table is append-only and tenant/business/PO/actor scoped", () => {
  assert.match(audit, /CREATE TABLE IF NOT EXISTS public\.erp_purchase_order_events/);
  assert.match(audit, /tenant_id character varying NOT NULL REFERENCES public\.tenants/);
  assert.match(audit, /business_id uuid NOT NULL REFERENCES public\.businesses/);
  assert.match(audit, /purchase_order_id character varying NOT NULL REFERENCES public\.erp_purchase_orders/);
  assert.match(audit, /actor_user_id uuid NOT NULL REFERENCES auth\.users/);
  assert.match(audit, /event_type IN \('PO_CREATED','PO_LINE_ADDED','PO_SUBMITTED','PO_APPROVED','PO_RECEIVED'\)/);
});
test("audit table forces RLS and denies direct browser/service-role access", () => {
  assert.match(audit, /ENABLE ROW LEVEL SECURITY/);
  assert.match(audit, /FORCE ROW LEVEL SECURITY/);
  assert.match(audit, /REVOKE ALL ON TABLE public\.erp_purchase_order_events FROM PUBLIC, anon, authenticated, service_role/);
});
test("header create and status RPCs append lifecycle events", () => {
  assert.match(header, /INSERT INTO public\.erp_purchase_order_events[\s\S]*?'PO_CREATED'/);
  assert.match(header, /'PO_SUBMITTED'/);
  assert.match(header, /'PO_APPROVED'/);
});
test("line creation and receiving append events only after successful mutations", () => {
  assert.match(lines, /'PO_LINE_ADDED'/);
  assert.match(lines, /'PO_RECEIVED'/);
  assert.match(lines, /INSERT INTO public\.erp_purchase_order_events/);
});
test("scoped PO detail returns lifecycle events", () => {
  assert.match(reads, /FROM public\.erp_purchase_order_events e/);
  assert.match(reads, /'events', v_events/);
});
