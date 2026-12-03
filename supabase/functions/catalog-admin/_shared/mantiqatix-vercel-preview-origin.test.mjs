import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedMantiqatiXDemoVercelOrigin } from "./mantiqatix-vercel-preview-origin.mjs";

test("allows the stable DEMO Vercel hosts", () => {
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin("https://mnti-demo.vercel.app"), true);
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin("https://mnti-demo-islamnagy2022-6503.vercel.app"), true);
});

test("allows only this account's HTTPS DEMO preview hosts", () => {
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin("https://mnti-demo-bimhz5b7y-islamnagy2022-6503.vercel.app"), true);
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin("https://mnti-demo-git-integration-demo-supaba-9961e2-islamnagy2022-6503.vercel.app"), true);
});

test("rejects non-HTTPS, credentials, ports, and unrelated hosts", () => {
  for (const origin of [
    "http://mnti-demo-bimhz5b7y-islamnagy2022-6503.vercel.app",
    "https://mnti-demo-bimhz5b7y-islamnagy2022-6503.vercel.app:444",
    "https://user@mnti-demo-bimhz5b7y-islamnagy2022-6503.vercel.app",
    "https://mnti-demo-bimhz5b7y-islamnagy2022-6503.vercel.app.evil.invalid",
    "https://other-project-bimhz5b7y-islamnagy2022-6503.vercel.app",
    "https://mnti-demo-bimhz5b7y-someone-else.vercel.app",
    "https://not-mnti-demo.vercel.app",
  ]) assert.equal(isAllowedMantiqatiXDemoVercelOrigin(origin), false, origin);
});

test("rejects null, empty, malformed, and overlong origins", () => {
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin(null), false);
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin(""), false);
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin("not a URL"), false);
  assert.equal(isAllowedMantiqatiXDemoVercelOrigin("https://" + "a".repeat(320) + ".vercel.app"), false);
});
