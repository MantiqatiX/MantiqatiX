import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

assert.match(source, /auth\.getUser\(auth\.slice\(7\)\.trim\(\)\)/);
assert.match(source, /user\.is_anonymous/);
assert.match(source, /schema\("private"\)\.rpc\("review_business_approval_atomic"/);
assert.match(source, /p_actor_user_id:user\.id/);
assert.match(source, /p_approval_request_id:approvalId/);
assert.match(source, /p_action:action/);

console.log("BUSINESS_APPROVAL_AUTHORIZATION_CONTRACT=PASS");
