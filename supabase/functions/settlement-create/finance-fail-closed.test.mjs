import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("settlement financial posting requires a ledger-authority contract and does not call the service-role RPC", async () => {
  const source = await read("../settlement-financial-atomic/index.ts");
  assert.match(source, /SETTLEMENT_LEDGER_AUTHORITY_REQUIRED/);
  assert.match(source, /}, 503\)/);
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(source, /create_settlement_and_post_journal/);
});

test("direct financial journal posting remains closed until an actor-scoped ledger contract exists", async () => {
  const source = await read("../financial-journal/index.ts");
  assert.match(source, /JOURNAL_POSTING_AUTHORITY_REQUIRED/);
  assert.match(source, /}, 503\)/);
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(source, /post_financial_journal/);
});


test("pending settlement creation stays disabled until an actor- and business-scoped database RPC exists", async () => {
  const source = await read("../settlement-create/index.ts");
  assert.match(source, /SETTLEMENT_REQUEST_DATABASE_CONTRACT_REQUIRED/);
  assert.match(source, /}, 503\)/);
  assert.doesNotMatch(source, /\.rpc\("create_settlement_backend"/);
  assert.doesNotMatch(source, /SUPABASE_ANON_KEY/);
});
