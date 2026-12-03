import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");

test("Production API uses the canonical MantiqatiX Pages origin", () => {
  assert.ok(source.includes('const CANONICAL_ORIGIN = "https://mantiqatix.github.io"'));
  assert.ok(source.includes('"Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : CANONICAL_ORIGIN'));
  assert.ok(source.includes('"http://localhost:3000"'));
  assert.ok(source.includes('"http://localhost:5173"'));
  assert.doesNotMatch(source, /islamnagy2022-eng\.github\.io/);
});

test("branch-specific catalog responses exclude sibling-branch price rows", () => {
  assert.ok(source.includes('let priceQuery = supabaseAdmin.from("catalog_item_prices")'));
  assert.ok(source.includes('if (branchId) priceQuery = priceQuery.or(`branch_id.is.null,branch_id.eq.${branchId}`);'));
  assert.ok(source.includes('const [pricesRes, optionsRes] = await Promise.all([\n      priceQuery,'));
});
