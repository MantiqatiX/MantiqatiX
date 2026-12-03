import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../supabase/functions/demo-order-create/index.ts", import.meta.url),
  "utf8",
);
const guard = await readFile(
  new URL("../supabase/functions/demo-order-create/guards.ts", import.meta.url),
  "utf8",
);

assert.match(source, /const auth = req\.headers\.get\(["']Authorization["']\)/);
assert.match(source, /admin\.auth\.getUser\(auth\.slice\(7\)\.trim\(\)\)/);
assert.match(source, /user\.is_anonymous/);
assert.match(source, /hasExactlyOneActiveDemoCustomerMembership\(customerMemberships, user\.id, ["']MNTY-PLATFORM["']\)/);
assert.match(source, /business\.settings\?\.environment !== ["']DEMO["']/);
assert.match(source, /business\.settings\?\.catalog_public_enabled !== true/);
assert.match(source, /branch\.settings\?\.environment !== ["']DEMO["']/);
assert.match(source, /isPubliclyOrderableDemoItem\(item, orderScope\)/);
assert.match(source, /admin\.rpc\(["']create_order_backend["']/);
assert.match(source, /p_subtotal:\s*0/);
assert.match(source, /p_total_amount:\s*0/);
assert.match(source, /p_metadata:\s*\{[^}]*environment:\s*["']DEMO["'][^}]*payments_enabled:\s*false/s);
assert.match(source, /https:\/\/mantiqatix\.github\.io/);
assert.doesNotMatch(source, /detail:\s*error\.message/);
assert.match(source, /return reply\(\{ error: ["']DEMO_ORDER_CREATION_FAILED["'] \}, 400, origin\)/);

assert.match(guard, /row\.business_id \|\| ""\) === scope\.businessId/);
assert.match(guard, /metadata\.environment === ["']DEMO["']/);
assert.match(guard, /metadata\.synthetic_only === true/);
assert.match(guard, /publicMetadata\.is_available === true/);
assert.match(guard, /publicMetadata\.show_price === true/);

console.log("DEMO_ORDER_CREATE_SECURITY_CONTRACT=PASS; authenticated CUSTOMER membership, isolated DEMO scope, public opt-in, server-side pricing/RPC, no payments, and sanitized errors");
