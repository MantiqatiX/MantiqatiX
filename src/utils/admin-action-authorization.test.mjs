import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPlatformAdminRole } from "./admin-action-authorization.mjs";

test("only trusted admin and super_admin application roles permit admin actions", () => {
  assert.equal(isPlatformAdminRole("admin"), true);
  assert.equal(isPlatformAdminRole("super_admin"), true);
  assert.equal(isPlatformAdminRole("ADMIN"), true);
  assert.equal(isPlatformAdminRole("guest"), false);
  assert.equal(isPlatformAdminRole("subscriber"), false);
  assert.equal(isPlatformAdminRole("customer"), false);
  assert.equal(isPlatformAdminRole("SUPER_ADMIN "), true);
});

test("unknown, missing, and malformed roles fail closed", () => {
  for (const role of [undefined, null, "", "owner", "business_owner", "manager", "platform_admin", {}, 1]) {
    assert.equal(isPlatformAdminRole(role), false);
  }
});

test("campaign admin mode is not granted unconditionally", () => {
  const source = readFileSync(new URL("../context/AppContext.tsx", import.meta.url), "utf8");
  assert.match(source, /const isAdminUser = isPlatformAdminRole\(authSession\.role\)/);
  assert.doesNotMatch(source, /isAdminUser\s*=\s*[^;]*\|\|\s*true/);
});

test("free admin advertising is guarded before creating the ad request", () => {
  const source = readFileSync(new URL("../context/AppContext.tsx", import.meta.url), "utf8");
  const start = source.indexOf("const publishCampaignAsFreeAdminAd");
  const end = source.indexOf("const pickedForYouBusinesses", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  assert.match(handler, /if\s*\(!isPlatformAdminRole\(authSession\.role\)\)/);
  assert.ok(handler.indexOf("isPlatformAdminRole(authSession.role)") < handler.indexOf("const newAd"));
});

test("admin-free package grants are opt-in and role-checked; wallet charges require a business wallet", () => {
  const source = readFileSync(new URL("../context/AppContext.tsx", import.meta.url), "utf8");
  const start = source.indexOf("const upgradeBusinessSectorPackage");
  const end = source.indexOf("// =========================================================================", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  assert.match(handler, /paymentMode:\s*'wallet'\s*\|\s*'admin_free'\s*=\s*'wallet'/);
  assert.match(handler, /const isAdminFreeGrant = paymentMode === 'admin_free'/);
  assert.match(handler, /if \(isAdminFreeGrant && !isPlatformAdminRole\(authSession\.role\)\)/);
  assert.match(handler, /if\s*\(!bizWallet\)/);
  assert.doesNotMatch(handler, /\|\|\s*currentWallet/);
});

test("development-stage activation defaults to wallet payment", () => {
  const source = readFileSync(new URL("../context/AppContext.tsx", import.meta.url), "utf8");
  assert.match(source, /paymentMode:\s*'admin_free'\s*\|\s*'wallet'\s*=\s*'wallet'/);
});

test("merchant and guest UI does not show free platform advertising controls", () => {
  const marketing = readFileSync(new URL("../components/common/SmartMarketingModal.tsx", import.meta.url), "utf8");
  const sector = readFileSync(new URL("../components/common/SectorDevelopmentModal.tsx", import.meta.url), "utf8");
  assert.match(marketing, /isAdmin\s*\?\s*\(/);
  assert.match(sector, /isAdmin\s*&&\s*\(/);
  assert.match(sector, /useState<'admin_free'\s*\|\s*'wallet'>\('wallet'\)/);
});
