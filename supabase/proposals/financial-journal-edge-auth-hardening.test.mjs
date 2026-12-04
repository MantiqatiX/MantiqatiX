import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./FINANCIAL_JOURNAL_EDGE_AUTH_HARDENING.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/financial-journal/index.ts", import.meta.url), "utf8");

assert.match(sql, /ALTER FUNCTION public\.post_financial_journal\(jsonb, jsonb\)[\s\S]*search_path TO 'pg_catalog, public, auth'/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.post_financial_journal_authenticated/);
assert.match(sql, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
assert.match(sql, /auth\.uid\(\)/);
assert.match(sql, /auth\.jwt\(\)/);
assert.match(sql, /public\.assert_financial_membership\(v_tenant\)/);
assert.match(sql, /pg_catalog\.pg_advisory_xact_lock/);
assert.match(sql, /JOURNAL_ID_ALREADY_EXISTS/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.post_financial_journal_authenticated\(jsonb, jsonb\)[\s\S]*FROM PUBLIC, anon/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.post_financial_journal_authenticated\(jsonb, jsonb\)[\s\S]*TO authenticated/);
assert.match(edge, /SUPABASE_ANON_KEY/);
assert.match(edge, /userClient\.auth\.getUser\(\)/);
assert.match(edge, /userClient\.rpc\("post_financial_journal_authenticated"/);
assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY|admin\.rpc\(/);
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);

console.log("FINANCIAL_JOURNAL_EDGE_AUTH_HARDENING=PASS");
