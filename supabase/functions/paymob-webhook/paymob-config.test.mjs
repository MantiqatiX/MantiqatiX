import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const config = await readFile(new URL("../../config.toml", import.meta.url), "utf8");

test("Paymob callback preserves the production no-JWT/HMAC-authenticated boundary", () => {
  assert.match(config, /\[functions\.paymob-webhook\]/);
  assert.match(config, /verify_jwt\s*=\s*false/);
});
