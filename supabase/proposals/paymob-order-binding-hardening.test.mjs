import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./PAYMOB_ORDER_BINDING_HARDENING.sql", import.meta.url), "utf8");

test("digital page finalization requires the signed provider order ID", () => {
  assert.ok(sql.includes("CREATE OR REPLACE FUNCTION public.finalize_digital_page_payment_intent_backend("));
  assert.ok(sql.includes("p_provider_order_id text"));
  assert.ok(sql.includes("provider_order_id = p_provider_order_id"));
  assert.ok(sql.includes("AND provider_order_id IS NULL"));
  assert.ok(sql.includes("p_provider_order_id !~ '^[1-9][0-9]{0,19}$'"));
  assert.ok(sql.includes("NULLIF(pg_catalog.btrim(p_provider_order_id), '') IS NULL"));
  assert.ok(sql.includes("auth.uid() <> p_user_id"));
  assert.ok(sql.includes("p_user_id IS NULL"));
  assert.ok(sql.includes("auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false'"));
});

test("the unbound legacy overload is revoked and only the bound overload is granted", () => {
  assert.ok(sql.includes("REVOKE ALL ON FUNCTION public.finalize_digital_page_payment_intent_backend(uuid, uuid, text, text)"));
  assert.ok(sql.includes("FROM PUBLIC, anon, authenticated"));
  assert.ok(sql.includes("GRANT EXECUTE ON FUNCTION public.finalize_digital_page_payment_intent_backend(uuid, uuid, text, text, text)"));
  assert.ok(!sql.includes("GRANT EXECUTE ON FUNCTION public.finalize_digital_page_payment_intent_backend(uuid, uuid, text, text)\n"));
});

test("failed ordinary Paymob callbacks persist the event and intent state atomically", () => {
  assert.ok(sql.includes("CREATE OR REPLACE FUNCTION public.process_failed_provider_payment("));
  assert.ok(sql.includes("auth.role() IS DISTINCT FROM 'service_role'"));
  assert.ok(sql.includes("FROM PUBLIC, anon, authenticated, service_role"));
  assert.ok(sql.includes("TO service_role"));
  assert.ok(sql.includes("provider_order_id IS DISTINCT FROM p_provider_order_id"));
  assert.ok(sql.includes("p_provider_confirmed_amount"));
  assert.ok(sql.includes("p_provider_confirmed_currency"));
  assert.ok(sql.includes("NULLIF(pg_catalog.btrim(p_provider_confirmed_currency), '') IS NULL"));
  assert.ok(sql.includes("CANNOT_DOWNGRADE_SUCCEEDED_PAYMENT"));
  assert.ok(sql.includes("ON CONFLICT (provider, external_event_id) DO NOTHING"));
  assert.ok(sql.includes("SET status = 'FAILED'"));
  assert.ok(sql.includes("v_intent.status NOT IN ('CREATED', 'PENDING')"));
  assert.ok(sql.includes("FOR UPDATE"));
});

test("MantiGO Paymob order IDs are unique and duplicate preflight fails closed", () => {
  assert.ok(sql.includes("DUPLICATE_MANTIGO_PAYMOB_ORDER_IDS"));
  assert.ok(sql.includes("CREATE UNIQUE INDEX IF NOT EXISTS mantigo_financial_ledger_paymob_order_id_uidx"));
  assert.ok(sql.includes("metadata ->> 'paymob_intention_order_id'"));
});

test("proposal is transaction-wrapped and non-destructive", () => {
  assert.ok(sql.trimStart().startsWith("-- REVIEW PROPOSAL ONLY"));
  assert.ok(sql.includes("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
  assert.ok(!sql.includes("DROP TABLE"));
  assert.ok(!sql.includes("TRUNCATE"));
  assert.ok(!sql.includes("DELETE FROM"));
});
