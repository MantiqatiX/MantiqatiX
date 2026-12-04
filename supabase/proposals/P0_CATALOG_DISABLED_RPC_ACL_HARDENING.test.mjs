import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_CATALOG_DISABLED_RPC_ACL_HARDENING.sql", import.meta.url), "utf8");

test("disabled combined item-price SECURITY DEFINER RPC is revoked from public API roles", () => {
  assert.equal((sql.match(/REVOKE ALL ON FUNCTION public\.upsert_catalog_item_and_price_backend\(/g) || []).length, 3);
  assert.match(sql, /\) FROM PUBLIC;/);
  assert.match(sql, /\) FROM anon;/);
  assert.match(sql, /\) FROM authenticated;/);
  assert.doesNotMatch(sql, /GRANT EXECUTE/);
});

test("exact RPC signature is preserved in each revoke statement", () => {
  assert.equal((sql.match(/timestamp with time zone/g) || []).length, 6);
  assert.match(sql, /character varying,[\s\S]*?uuid,[\s\S]*?jsonb/);
});

test("proposal remains review-only", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /Confirm[\s\S]*external\/legacy clients/);
});
