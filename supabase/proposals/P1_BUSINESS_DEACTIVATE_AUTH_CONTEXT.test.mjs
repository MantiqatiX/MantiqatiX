import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sql = readFileSync(new URL("./P1_BUSINESS_DEACTIVATE_AUTH_CONTEXT.sql", import.meta.url), "utf8");
const edge = readFileSync(new URL("../functions/business-deactivate/index.ts", import.meta.url), "utf8");

test("deactivation RPC derives actor from the authenticated JWT", () => {
  assert.match(sql, /v_actor uuid := auth\.uid\(\)/);
  assert.match(sql, /auth\.jwt\(\)/);
  assert.match(sql, /public\.mnty_can_platform_admin\(\)/);
  assert.match(sql, /m\.user_id = v_actor/);
  assert.match(sql, /upper\(m\.role\) IN \('OWNER', 'ADMIN', 'MANAGER'\)/);
});

test("RPC is authenticated-only, not service-role or public", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.deactivate_business\(uuid, text\)[\s\S]*?FROM PUBLIC, anon, authenticated, service_role/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.deactivate_business\(uuid, text\)[\s\S]*?TO authenticated/);
});

test("Edge Function forwards the user JWT to the RPC", () => {
  assert.match(edge, /SUPABASE_ANON_KEY/);
  assert.match(edge, /global:\s*\{\s*headers:\s*\{\s*Authorization:\s*authorization/);
  assert.match(edge, /userClient\.auth\.getUser\(\)/);
  assert.match(edge, /userClient\.rpc\("deactivate_business"/);
  assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /ALLOWED_ORIGINS/);
});
