import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./BUSINESS_DEFAULT_OWNER_TRIGGER_RETIREMENT.sql", import.meta.url), "utf8");

assert.match(sql, /DROP TRIGGER IF EXISTS trg_assign_default_owner_to_unowned_business\s+ON public\.businesses/);
assert.match(sql, /DROP FUNCTION IF EXISTS public\.assign_default_owner_to_unowned_business\(\)/);
assert.ok(sql.indexOf("DROP TRIGGER") < sql.indexOf("DROP FUNCTION"), "trigger must be removed before its function");
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);
assert.doesNotMatch(sql, /INSERT INTO public\.user_memberships|UPDATE public\.user_memberships|DELETE FROM public\.user_memberships/i);
assert.match(sql, /business-register Edge Function intentionally creates PENDING businesses/);
assert.match(sql, /atomic approval function later creates the requester's[\s\S]*BUSINESS_OWNER membership/);

console.log("BUSINESS_DEFAULT_OWNER_TRIGGER_RETIREMENT=PASS");
