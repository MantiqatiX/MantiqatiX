import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./PAYMOB_ORDER_BINDING_HARDENING.sql", import.meta.url), "utf8");

test("digital page finalization requires the signed provider order ID", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.finalize_digital_page_payment_intent_backend\([\s\S]*p_provider_order_id text/);
  assert.match(sql, /provider_order_id = p_provider_order_id/);
  assert.match(sql, /AND provider_order_id IS NULL/);
  assert.match(sql, /p_provider_order_id !~ '\^\[1-9\]\[0-9\]\{0,19\}\
  assert.match(sql, /auth\.uid\(\) <> p_user_id/);
  assert.match(sql, /p_user_id IS NULL/);
  assert.match(sql, /auth\.jwt\(\) ->> 'is_anonymous'\) IS DISTINCT FROM 'false'/);
});

test("the unbound legacy overload is revoked and only the bound overload is granted", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.finalize_digital_page_payment_intent_backend\(uuid, uuid, text, text\)\s+FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.finalize_digital_page_payment_intent_backend\(uuid, uuid, text, text, text\)\s+TO authenticated/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\.finalize_digital_page_payment_intent_backend\(uuid, uuid, text, text\)/);
});

test("MantiGO Paymob order IDs are unique and duplicate preflight fails closed", () => {
  assert.match(sql, /DUPLICATE_MANTIGO_PAYMOB_ORDER_IDS/);
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS mantigo_financial_ledger_paymob_order_id_uidx/);
  assert.match(sql, /metadata ->> 'paymob_intention_order_id'/);
});

test("proposal is transaction-wrapped and non-destructive", () => {
  assert.ok(sql.trimStart().startsWith("-- REVIEW PROPOSAL ONLY"));
  assert.ok(sql.includes("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
/);
  assert.match(sql, /NULLIF\(pg_catalog\.btrim\(p_provider_order_id\), ''\) IS NULL/);
  assert.match(sql, /auth\.uid\(\) <> p_user_id/);
  assert.match(sql, /auth\.jwt\(\) ->> 'is_anonymous'\) IS DISTINCT FROM 'false'/);
});

test("the unbound legacy overload is revoked and only the bound overload is granted", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.finalize_digital_page_payment_intent_backend\(uuid, uuid, text, text\)\s+FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.finalize_digital_page_payment_intent_backend\(uuid, uuid, text, text, text\)\s+TO authenticated/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\.finalize_digital_page_payment_intent_backend\(uuid, uuid, text, text\)/);
});

test("MantiGO Paymob order IDs are unique and duplicate preflight fails closed", () => {
  assert.match(sql, /DUPLICATE_MANTIGO_PAYMOB_ORDER_IDS/);
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS mantigo_financial_ledger_paymob_order_id_uidx/);
  assert.match(sql, /metadata ->> 'paymob_intention_order_id'/);
});

test("proposal is transaction-wrapped and non-destructive", () => {
  assert.ok(sql.trimStart().startsWith("-- REVIEW PROPOSAL ONLY"));
  assert.ok(sql.includes("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
