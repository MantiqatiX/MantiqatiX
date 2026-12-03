import assert from 'node:assert/strict';
import fs from 'node:fs';

const edge = fs.readFileSync('supabase/functions/owner-orders/index.ts', 'utf8');
assert.ok(edge.includes('"https://mantiqatix.github.io"'), 'Owner orders must allow only the canonical production origin');
assert.ok(!edge.includes('islamnagy2022-eng.github.io'), 'Obsolete GitHub Pages origin must not be allowed');
assert.ok(edge.includes('admin.auth.getUser(token)'), 'Owner orders must verify the bearer with Supabase Auth');
assert.ok(edge.includes('.eq("user_id", user.id)') &&
  edge.includes('.eq("tenant_id", tenantId)') &&
  edge.includes('.eq("status", "ACTIVE")'),
  'Owner order access must be based on the authenticated active membership');
const readPermissionStart = edge.indexOf('function hasOrderReadPermission');
const readPermissionEnd = edge.indexOf('function safeItems', readPermissionStart);
const readPermissionHelper = edge.slice(readPermissionStart, readPermissionEnd);
assert.ok(readPermissionHelper.includes('permissions.orders_read === false') &&
  !readPermissionHelper.includes('orders_read_only === true'),
  'A read-only membership may view its scoped order inbox while write permission remains separately gated');
assert.ok(edge.includes('membershipBusinessId === businessId') &&
  edge.includes('membershipBranchId === branchId'),
  'Business and branch-scoped memberships must match the exact requested workspace');
assert.ok(edge.includes('role === "OWNER" && !membershipBusinessId && !membershipBranchId'),
  'Only a tenant-wide OWNER may enumerate the tenant business scope');
assert.ok(edge.includes('.eq("tenant_id", tenantId)') &&
  edge.includes('.eq("business_id", businessId)') &&
  edge.includes('.eq("branch_id", branchId)'),
  'The service-role order query must be filtered by tenant, business, and branch');
assert.ok(edge.includes('safeItems(raw.items_json)') &&
  !edge.includes('metadata: raw.metadata') &&
  !edge.includes('pricing_snapshot:'),
  'Order payload must expose sanitized item details and exclude internal metadata/pricing hashes');

const client = fs.readFileSync('src/lib/catalogAdminClient.ts', 'utf8');
assert.ok(client.includes("'/functions/v1/owner-orders'") &&
  client.includes('credentials: \'omit\'') &&
  client.includes('Authorization: \'Bearer \' + session.access_token'),
  'Owner portal must call the scoped Edge Function with the verified user token and omit cookies');

const portal = fs.readFileSync('src/components/public/PublicOwnerPortal.tsx', 'utf8');
assert.ok(portal.includes('loadOwnerOrders(session, selectedWorkspace)') &&
  portal.includes('طلبات هذا الفرع') &&
  portal.includes('لا توجد طلبات مسجلة لهذا الفرع'),
  'Owner portal must load and render the branch-scoped order inbox');

const statusMigration = fs.readFileSync('supabase/migrations/20261203_enforce_branch_scope_on_order_status_updates.sql', 'utf8');
assert.ok(statusMigration.includes('m.branch_id IS NULL OR m.branch_id = v_order.branch_id') &&
  statusMigration.includes('m.business_id = v_order.business_id') &&
  statusMigration.includes('p_user_id IS DISTINCT FROM auth.uid()') &&
  statusMigration.includes("v_order.status IN ('PENDING', 'CREATED')"),
  'Order status RPC must enforce matching business and branch membership for the authenticated actor');
assert.ok(statusMigration.includes('INSERT INTO public.order_status_history') &&
  statusMigration.includes('old_status') &&
  statusMigration.includes('new_status') &&
  statusMigration.includes('changed_by') &&
  !statusMigration.includes('notes = coalesce(p_reason, notes)') &&
  statusMigration.includes('REASON_TOO_LONG'),
  'Order status changes must be audited atomically without overwriting the customer notes');

const permissionMigration = fs.readFileSync('supabase/migrations/20261203_honor_order_update_membership_permissions.sql', 'utf8');
assert.ok(permissionMigration.includes("m.permissions ->> 'orders_update'") &&
  permissionMigration.includes("m.permissions ->> 'orders'") &&
  permissionMigration.includes("m.permissions ->> 'orders_read_only'") &&
  permissionMigration.includes("'{modules,ORDERS,update}'") &&
  permissionMigration.includes("'{modules,ORDERS,write}'") &&
  permissionMigration.includes("v_order.status IN ('PENDING', 'CREATED')") &&
  permissionMigration.includes("jsonb_array_elements_text") &&
  permissionMigration.includes("lower(action.value) IN ('update', 'write', 'manage')") &&
  permissionMigration.includes("(m.permissions #> '{modules,ORDERS}') ? 'update'") &&
  permissionMigration.includes("IS DISTINCT FROM 'object'"),
  'Order status updates must honor explicit membership-level order write restrictions');

const statusFunction = fs.readFileSync('supabase/functions/order-status-update/index.ts', 'utf8');
assert.ok(statusFunction.includes('userClient.rpc("update_order_status_backend"') &&
  statusFunction.includes('Authorization:`Bearer ${token}`') &&
  !statusFunction.includes('admin.rpc("update_order_status_backend"'),
  'Order status RPC must receive the verified customer/merchant JWT so auth.uid() is correct');

const portalClient = fs.readFileSync('src/lib/catalogAdminClient.ts', 'utf8');
assert.ok(portalClient.includes("'/functions/v1/order-status-update'") &&
  portalClient.includes('updateOwnerOrderStatus') &&
  portalClient.includes('credentials: \'omit\''),
  'Owner order status writes must go through the authenticated Edge Function with cookies omitted');

assert.ok(portal.includes('updateOwnerOrderStatus(session, selectedWorkspace, order.id, action.status)') === false,
  'Do not bypass the isolated order action handler');
assert.ok(portal.includes('handleUpdateOrderStatus(order.id, action.status)') &&
  portal.includes('OUT_FOR_DELIVERY') &&
  portal.includes('DELIVERED') &&
  portal.includes('CONFIRMED'),
  'Owner order status actions must expose the permitted operational progression only');
assert.ok(portal.includes('const canUpdateOwnerOrders =') &&
  portal.includes('permissions.orders_update !== false') &&
  portal.includes('permissions.orders_read_only !== true') &&
  portal.includes('Array.isArray(orderModule)') &&
  portal.includes("'update' in orderSettings") &&
  portal.includes('orderModuleAllowsWrite') &&
  portal.includes('canUpdateOwnerOrders && nextOrderStatuses[order.status]'),
  'Owner order status controls must be hidden when the workspace role or order permissions are read-only');

console.log('OWNER_ORDERS_SCOPE=PASS; authenticated membership, tenant/business/branch filter, sanitized output, owner portal integration');
