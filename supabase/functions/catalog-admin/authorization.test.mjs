import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

test("ITEM_PRICE_UPSERT remains blocked before the legacy combined RPC call", () => {
  const actionGuard = source.indexOf('if (action === "ITEM_PRICE_UPSERT")');
  const disabledError = source.indexOf("CATALOG_ITEM_AND_PRICE_UPSERT_DISABLED", actionGuard);
  const legacyRpcCall = source.indexOf('userClient.rpc("upsert_catalog_item_and_price_backend")');

  assert.ok(actionGuard >= 0, "missing ITEM_PRICE_UPSERT guard");
  assert.ok(disabledError > actionGuard, "missing disabled-action error");
  assert.ok(legacyRpcCall > disabledError, "legacy RPC call should remain after the early-return guard");
  assert.match(source.slice(actionGuard, legacyRpcCall), /return out\([\s\S]*503\)/);
});

test("the disabled action cannot silently fall through to a successful response", () => {
  const actionGuard = source.indexOf('if (action === "ITEM_PRICE_UPSERT")');
  const nextAction = source.indexOf('if (action === "PRICE_UPSERT"', actionGuard);
  const guardBlock = source.slice(actionGuard, nextAction);
  assert.match(guardBlock, /error: "CATALOG_ITEM_AND_PRICE_UPSERT_DISABLED"/);
  assert.match(guardBlock, /reason: "ITEM_METADATA_PRESERVATION_REQUIRED"/);
  assert.match(guardBlock, /\}, 503\)/);
});
