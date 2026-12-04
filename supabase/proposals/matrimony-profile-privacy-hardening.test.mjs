import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./MATRIMONY_PROFILE_PRIVACY_HARDENING.sql", import.meta.url), "utf8");

assert.match(sql, /DROP POLICY IF EXISTS "matrimony_profiles_select"/);
assert.match(sql, /CREATE POLICY "matrimony_profiles_select_owner_or_platform_root"/);
assert.match(sql, /owner_user_id = \(SELECT auth\.uid\(\)\)/);
assert.match(sql, /public\.mnty_can_platform_admin\(\)/);
assert.match(sql, /DROP POLICY IF EXISTS "matrimony_profiles_update"/);
assert.match(sql, /CREATE POLICY "matrimony_profiles_update_owner_or_platform_root"/);
assert.match(sql, /WITH CHECK \([\s\S]*owner_user_id = \(SELECT auth\.uid\(\)\)[\s\S]*public\.mnty_can_platform_admin\(\)/);
assert.match(sql, /DROP POLICY IF EXISTS "matrimony_profiles_delete"/);
assert.match(sql, /CREATE POLICY "matrimony_profiles_delete_owner_or_platform_root"/);
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);

console.log("MATRIMONY_PROFILE_PRIVACY_HARDENING=PASS");
