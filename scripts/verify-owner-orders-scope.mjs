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

console.log('OWNER_ORDERS_SCOPE=PASS; authenticated membership, tenant/business/branch filter, sanitized output, owner portal integration');
