import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const config = await readFile(new URL("../../config.toml", import.meta.url), "utf8");
const entries = [...config.matchAll(/^\[functions\.([a-z0-9-]+)\]\s*\nverify_jwt = (true|false)$/gm)];
const flags = new Map(entries.map(([, slug, value]) => [slug, value === "true"]));
const expectedFalse = ["api","catalog-admin","cleanup-catalog-media","directory-listings","health","mantigo-payment-intent","mnty-push-dispatch","payment-webhook","paymob-webhook","public-catalog","public-catalog-directory"];

test("the gateway config records all 45 active Production functions", () => {
  assert.equal(entries.length, 45);
  assert.equal(flags.size, 45);
});

test("public and webhook functions preserve their live JWT verification settings", () => {
  for (const slug of expectedFalse) assert.equal(flags.get(slug), false, slug);
  assert.equal(flags.get("paymob-webhook"), false);
  assert.equal(flags.get("payment-intent"), true);
  assert.equal(flags.get("subscription-payment-intent"), true);
  assert.equal(flags.get("digital-page-payment-intent"), true);
});

test("the tracked gateway config contains no duplicate function sections", () => {
  assert.equal(flags.size, entries.length);
});
