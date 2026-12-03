import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

test("Paymob transaction lookup never trusts unsigned merchant_order_id", () => {
  assert.doesNotMatch(source, /merchant_order_id|merchantRef/);
  assert.match(source, /extractPaymobOrderId\(order\)/);
});

test("subscription, digital-page and regular payment intents correlate by signed provider_order_id", () => {
  const lookup = '.eq("provider_order_id",paymobOrderId)';
  assert.equal(source.split(lookup).length - 1, 3);
  assert.match(source, /metadata->>paymob_intention_order_id/);
  assert.match(source, /\.eq\("provider","PAYMOB"\)/);
});

test("MantiGO ledger is located by the signed intention_order_id stored in metadata", () => {
  assert.match(
    source,
    /from\("mantigo_financial_ledger"\)[\s\S]*?eq\("metadata->>paymob_intention_order_id",paymobOrderId\)/,
  );
  assert.match(source, /p_ledger_id:mantigo\.id/);
});

test("callback HMAC has the documented fixed SHA-512 hex length", () => {
  assert.match(source, /!\/\^\[0-9a-f\]\{128\}\$\/i\.test\(supplied\)/);
});

test("MantiGO financial writes are delegated to the atomic RPC", () => {
  const start = source.indexOf("const {data:mantigo}=");
  const end = source.indexOf('const {data:intent}=', start);
  assert.ok(start >= 0 && end > start);
  const section = source.slice(start, end);
  assert.match(section, /admin\.rpc\("process_verified_mantigo_paymob_callback"/);
  assert.doesNotMatch(section, /from\("mantigo_financial_ledger"\)\.update/);
  assert.doesNotMatch(section, /from\("payment_provider_events"\)\.insert/);
});

test("transaction reversal classification is driven by HMAC-covered flags", async () => {
  const helper = await readFile(new URL("./_shared/transaction-disposition.mjs", import.meta.url), "utf8");
  assert.match(helper, /flags\.is_refunded\s*\|\|\s*flags\.is_voided/);
  assert.doesNotMatch(helper, /transaction\.is_refund|transaction\.is_void|transaction\.refunded_amount_cents/);
});
