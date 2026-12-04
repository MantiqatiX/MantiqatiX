import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sql = readFileSync(new URL("./P1_SUBSCRIPTION_TRIAL_AUTHORIZATION.sql", import.meta.url), "utf8");
const edge = readFileSync(new URL("../functions/subscription-start-trial/index.ts", import.meta.url), "utf8");

test("database authorization is restricted to active business owners", () => {
  assert.match(sql, /m\.user_id\s*=\s*p_actor_user_id/);
  assert.match(sql, /m\.tenant_id\s*=\s*v_business\.tenant_id/);
  assert.match(sql, /m\.business_id\s*=\s*p_business_id/);
  assert.match(sql, /m\.status\s*=\s*'ACTIVE'/);
  assert.match(sql, /upper\(m\.role\)\s+IN\s*\('OWNER',\s*'BUSINESS_OWNER'\)/);
  assert.doesNotMatch(sql, /AND\s+m\.status\s*=\s*'ACTIVE'\s*\)\s*THEN\s*RAISE EXCEPTION 'forbidden'/i);
});

test("trial creation is serialized and idempotency is parameter-bound", () => {
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /FROM public\.businesses AS b[\s\S]*?FOR UPDATE/);
  assert.match(sql, /v_subscription\.business_id IS DISTINCT FROM p_business_id/);
  assert.match(sql, /v_subscription\.created_by IS DISTINCT FROM p_actor_user_id/);
  assert.match(sql, /v_subscription\.tier_code IS DISTINCT FROM v_tier_code/);
  assert.match(sql, /SUBSCRIPTION_IDEMPOTENCY_MISMATCH/);
  assert.match(sql, /SUBSCRIPTION_ALREADY_EXISTS/);
});

test("trial tier, duration and legal requirements are server-validated", () => {
  assert.match(sql, /p_trial_days < 1 OR p_trial_days > 90/);
  assert.match(sql, /subscription_tier_prices AS p[\s\S]*?p\.active = true/);
  assert.match(sql, /public\.legal_assert_action\([\s\S]*?'SUBSCRIPTION_ACTIVATION'/);
});

test("RPC execution remains service-role-only", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.start_business_trial_backend\([\s\S]*?FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.start_business_trial_backend\([\s\S]*?TO service_role/);
});

test("Edge Function verifies the bearer token and owner role before service RPC", () => {
  assert.match(edge, /admin\.auth\.getUser\(token\)/);
  assert.match(edge, /\.in\("role",\s*\["OWNER",\s*"BUSINESS_OWNER"\]\)/);
  assert.match(edge, /p_actor_user_id:\s*user\.id/);
  assert.match(edge, /req\.method === "OPTIONS"/);
  assert.match(edge, /ALLOWED_ORIGINS/);
  assert.doesNotMatch(edge, /body\.actorUserId|body\.userId/);
});
