import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/demo-order-status-update/index.ts", import.meta.url), "utf8");

assert.ok(source.includes('admin.auth.getUser(auth.slice(7).trim())'), "must validate the caller's bearer token");
assert.ok(source.includes("!user || user.is_anonymous"), "must reject anonymous users");
assert.ok(source.includes('tenantId !== "MNTY-PLATFORM"'), "must remain in the isolated DEMO tenant");
assert.ok(source.includes('["CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]'), "must allow only known status transitions");
assert.ok(source.includes('order.metadata?.environment !== "DEMO"'), "must reject non-DEMO orders");
assert.ok(source.includes('order.metadata?.payments_enabled !== false'), "must reject payment-enabled orders");
assert.ok(source.includes('order.metadata?.synthetic_only !== true'), "must reject non-synthetic orders");
assert.ok(source.includes('order.metadata?.source !== "MANTIQATIX_DEMO"'), "must reject orders from other order sources");
assert.ok(source.includes('business.settings?.environment !== "DEMO"'), "must validate DEMO business scope");
assert.ok(source.includes('branch.settings?.environment !== "DEMO"'), "must validate DEMO branch scope");
assert.ok(source.includes('.select("id,tenant_id,business_id,branch_id,customer_id,status,metadata")'), "must load order owner and current state before customer cancellation");
assert.ok(source.includes('order.customer_id === user.id && newStatus === "CANCELLED" && !["PENDING", "CREATED"].includes(String(order.status || "").toUpperCase())'), "customer cancellation must be denied after the pending/created states");
assert.ok(source.includes('admin.rpc("update_order_status_backend"'), "must use the restricted server-side status RPC");
assert.ok(!source.includes('.update({'), "must not write order status directly from the Edge Function");
assert.ok(source.includes('SUPABASE_SERVICE_ROLE_KEY'), "privileged credentials must stay server-side");

console.log("DEMO_ORDER_STATUS_UPDATE_SECURITY_CONTRACT=PASS");
