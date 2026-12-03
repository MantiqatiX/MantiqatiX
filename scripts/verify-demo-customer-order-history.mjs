import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const modal = await readFile(new URL("../src/components/auth/UserProfileModal.tsx", import.meta.url), "utf8");
const mapper = await readFile(new URL("../src/lib/demoCustomerOrders.ts", import.meta.url), "utf8");

assert.ok(modal.includes("supabase.auth.getUser()"), "must verify the current user with Supabase Auth");
assert.ok(modal.includes("user.id !== authSession.supabaseUserId"), "must reject a stale or mismatched local session");
assert.ok(modal.includes(".eq('tenant_id', 'MNTY-PLATFORM')"), "must be limited to the DEMO tenant");
assert.ok(modal.includes(".eq('customer_id', user.id)"), "must query only the verified customer's own orders");
assert.ok(modal.includes(".from('orders')"), "must read the server order table");
assert.ok(modal.includes(".from('order_status_history')"), "must read only the related order status history");
assert.ok(!modal.includes("service_role"), "browser code must not use a service-role key");
assert.ok(!modal.includes(".select('id,status,total_amount,currency,items_json,created_at,updated_at,customer_phone"), "must not fetch customer contact details into the history view");
assert.ok(!modal.includes("delivery_address"), "must not fetch or display the customer's delivery address in order history");
assert.ok(modal.includes("demo-order-status-update"), "customer cancellation must use the authenticated status Edge Function");
assert.ok(modal.includes("newStatus: 'CANCELLED'"), "customer cancellation must request only the cancel transition");
assert.ok(modal.includes("['PENDING', 'CREATED'].includes(statusKey)"), "customer cancellation UI must be limited to unstarted orders");
assert.ok(modal.includes("window.confirm('هل تريد إلغاء هذا الطلب؟')"), "customer cancellation must require explicit confirmation");
assert.ok(mapper.includes("mapDemoCustomerOrders"), "must map only the safe customer order summary");
assert.ok(!mapper.includes("customerPhone") && !mapper.includes("deliveryAddress"), "mapped order history must omit contact details");
assert.ok(!mapper.includes("reason:"), "internal status reasons must not be exposed to customers");

console.log("DEMO_CUSTOMER_ORDER_HISTORY_SECURITY_CONTRACT=PASS");
