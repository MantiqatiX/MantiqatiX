import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sql = readFileSync(new URL("./P1_SMM_ORDER_IDEMPOTENCY.sql", import.meta.url), "utf8");
const edge = readFileSync(new URL("../functions/smm-gateway/index.ts", import.meta.url), "utf8");

test("SMM order table stores a bounded, per-user idempotency key", () => {
  assert.match(sql, /ALTER TABLE public\.smm_orders[\s\S]*?ADD COLUMN IF NOT EXISTS idempotency_key text/);
  assert.match(sql, /smm_orders_idempotency_key_length_check/);
  assert.match(sql, /uq_smm_orders_user_idempotency[\s\S]*?ON public\.smm_orders \(user_id, idempotency_key\)/);
  assert.match(edge, /idempotency_key:\s*validatedOrder\.idempotencyKey/);
  assert.match(edge, /IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST/);
});

test("wallet debit is serialized and idempotent by order reference", () => {
  assert.match(sql, /uq_smm_wallet_transactions_user_reference_debit/);
  assert.match(sql, /FROM public\.smm_wallets AS w[\s\S]*?FOR UPDATE/);
  assert.match(sql, /reference_id = p_reference[\s\S]*?type = 'DEBIT'[\s\S]*?FOR UPDATE/);
  assert.match(sql, /v_existing_amount IS DISTINCT FROM -p_amount/);
  assert.match(sql, /WALLET_DEBIT_IDEMPOTENCY_MISMATCH/);
  assert.match(edge, /smm_debit_wallet/);
});

test("debit RPC remains service-role-only", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.smm_debit_wallet\(uuid, numeric, uuid\)[\s\S]*?FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.smm_debit_wallet\(uuid, numeric, uuid\)[\s\S]*?TO service_role/);
});
