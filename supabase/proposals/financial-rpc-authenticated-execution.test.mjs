import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./FINANCIAL_RPC_AUTHENTICATED_EXECUTION.sql", import.meta.url), "utf8");

assert.match(sql, /REVOKE ALL ON FUNCTION public\.post_financial_journal\(jsonb,jsonb\) FROM PUBLIC, anon/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.post_financial_journal\(jsonb,jsonb\) TO authenticated/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.post_financial_journal_backend\(uuid,jsonb,jsonb\) FROM PUBLIC, anon/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.post_financial_journal_backend\(uuid,jsonb,jsonb\) TO authenticated/);
assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\.create_settlement_backend/);
assert.match(sql, /create_settlement_backend remains ungranted pending beneficiary-to-tenant ownership validation/);
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);

console.log("FINANCIAL_RPC_AUTHENTICATED_EXECUTION=PASS");
