import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as tsModule from 'typescript';
const ts = tsModule.default ?? tsModule;
const root = new URL('./', import.meta.url);
async function loadTs(file) {
  const source = await readFile(new URL(file, root), 'utf8');
  const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 });
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}
const [{ resolvePurchaseOrderAccess, isPurchaseOrderApprover, isPurchaseOrderApprovalPending }, { invokePurchaseOrderFunction }] = await Promise.all([loadTs('purchaseOrderAccess.ts'), loadTs('purchaseOrdersClient.ts')]);
test('platform-only role cannot pass business-scoped PO access', () => {
  assert.deepEqual(resolvePurchaseOrderAccess({ supabaseMembershipStatus: 'loaded', supabaseMemberships: [{ membershipId: 'p', tenantId: 't', role: 'SUPER_ADMIN' }] }, 'b'), { ok: false, reason: 'missing_business_membership' });
});
test('active business membership is selected without mixing tenant or branch scopes', () => {
  const result = resolvePurchaseOrderAccess({ supabaseMembershipStatus: 'loaded', supabaseActiveMembershipId: 'm2', supabaseMemberships: [{ membershipId: 'm1', tenantId: 't1', businessId: 'b', role: 'MANAGER' }, { membershipId: 'm2', tenantId: 't2', businessId: 'b', branchId: 'br2', role: 'OWNER' }] }, 'b');
  assert.equal(result.ok, true); assert.equal(result.membership.tenantId, 't2'); assert.equal(result.membership.branchId, 'br2');
});
test('ambiguous memberships are denied without an active choice', () => {
  assert.deepEqual(resolvePurchaseOrderAccess({ supabaseMembershipStatus: 'loaded', supabaseMemberships: [{ membershipId: 'm1', tenantId: 't1', businessId: 'b', role: 'OWNER' }, { membershipId: 'm2', tenantId: 't2', businessId: 'b', role: 'OWNER' }] }, 'b'), { ok: false, reason: 'ambiguous_membership' });
});
test('only owner, business owner and admin can see approval action', () => {
  assert.equal(isPurchaseOrderApprover('owner'), true); assert.equal(isPurchaseOrderApprover('BUSINESS_OWNER'), true); assert.equal(isPurchaseOrderApprover('ADMIN'), true); assert.equal(isPurchaseOrderApprover('MANAGER'), false);
});
test('approval UI recognizes submitted and threshold-routed pending approval states', () => {
  assert.equal(isPurchaseOrderApprovalPending('SUBMITTED'), true);
  assert.equal(isPurchaseOrderApprovalPending('pending_approval'), true);
  assert.equal(isPurchaseOrderApprovalPending('APPROVED'), false);
  assert.equal(isPurchaseOrderApprovalPending('DRAFT'), false);
});
test('function invocation fails closed without a session', async () => {
  let invoked = false;
  const r = await invokePurchaseOrderFunction({ auth: { getSession: async () => ({ data: { session: null }, error: null }) }, functions: { invoke: async () => { invoked = true; return { data: {}, error: null }; } } }, 'erp-purchase-orders', {});
  assert.equal(r.success, false); assert.equal(invoked, false);
});
test('function invocation forwards caller JWT only as Authorization header', async () => {
  let actual;
  const r = await invokePurchaseOrderFunction({ auth: { getSession: async () => ({ data: { session: { access_token: 'short-lived-test-token' } }, error: null }) }, functions: { invoke: async (name, options) => { actual = { name, options }; return { data: { orders: [] }, error: null }; } } }, 'erp-purchase-orders', { businessId: 'b' });
  assert.equal(r.success, true); assert.equal(actual.name, 'erp-purchase-orders'); assert.equal(actual.options.headers.Authorization, 'Bearer short-lived-test-token'); assert.deepEqual(actual.options.body, { businessId: 'b' }); assert.equal('access_token' in actual.options.body, false);
});
test('provider errors never become a false success', async () => {
  const error = new Error('rpc failed');
  const r = await invokePurchaseOrderFunction({ auth: { getSession: async () => ({ data: { session: { access_token: 'token' } }, error: null }) }, functions: { invoke: async () => ({ data: null, error }) } }, 'erp-purchase-order-create', {});
  assert.equal(r.success, false); assert.equal(r.error, error);
});
test('all P5 Edge Functions bound caller-controlled request IDs', async () => {
  const functions = ['erp-purchase-order-create','erp-purchase-order-detail','erp-purchase-order-item','erp-purchase-order-lookups','erp-purchase-order-status','erp-purchase-orders','erp-purchase-receive'];
  for (const name of functions) {
    const source = await readFile(new URL(`../../supabase/functions/${name}/index.ts`, root), 'utf8');
    assert.ok(source.includes('const candidateRequestId = req.headers.get("x-request-id")?.trim() ?? "";'), name);
    assert.ok(source.includes('/^[A-Za-z0-9._:-]{1,64}$/.test(candidateRequestId)'), name);
  }
});
test('workspace uses P5 Edge Functions and does not write directly to operational tables', async () => {
  const source = await readFile(new URL('../components/merchant/PurchaseOrdersWorkspace.tsx', root), 'utf8');
  for (const name of ['erp-purchase-orders','erp-purchase-order-detail','erp-purchase-order-create','erp-purchase-order-item','erp-purchase-order-status','erp-purchase-receive','erp-purchase-order-lookups']) assert.ok(source.includes(name), name);
  assert.doesNotMatch(source, /\.from\(['"](erp_purchase_orders|erp_purchase_order_items|erp_purchase_receipts|stock_balances|inventory_transactions|catalog_items|warehouses)['"]\)/);
});


test('workspace clears previous tenant data before loading a new membership scope', async () => {
  const source = await readFile(new URL('../components/merchant/PurchaseOrdersWorkspace.tsx', root), 'utf8');
  assert.match(source, /setOrders\(\[\]\);[\s\S]*setProducts\(\[\]\);[\s\S]*setWarehouses\(\[\]\);[\s\S]*setDetail\(null\);[\s\S]*setSelected\(''\)/);
  assert.match(source, /if \(cancelled\) return/);
});
test('line and receipt requests retain stable idempotency IDs until success', async () => {
  const source = await readFile(new URL('../components/merchant/PurchaseOrdersWorkspace.tsx', root), 'utf8');
  assert.match(source, /id:lineRequestId/);
  assert.match(source, /setLineRequestId\(uid\(\)\)/);
  assert.match(source, /id:receiptRequestId/);
  assert.match(source, /setReceiptRequestId\(uid\(\)\)/);
  assert.doesNotMatch(source, /erp-purchase-order-item',\{id:uid\(\)/);
  assert.doesNotMatch(source, /erp-purchase-receive',\{id:uid\(\)/);
});

test('line and receipt idempotency keys rotate only after detail refresh succeeds', async () => {
  const source = await readFile(new URL('../components/merchant/PurchaseOrdersWorkspace.tsx', root), 'utf8');
  const lineStart = source.indexOf('const addLine = async');
  const lineEnd = source.indexOf('const status =', lineStart);
  const lineFlow = source.slice(lineStart, lineEnd);
  assert.ok(lineStart >= 0 && lineEnd > lineStart);
  assert.ok(lineFlow.indexOf("await call('erp-purchase-order-item'") < lineFlow.indexOf('await readDetail('));
  assert.ok(lineFlow.indexOf('await readDetail(') < lineFlow.indexOf('setLineRequestId(uid())'));
  const receiveStart = source.indexOf('const receive = async');
  const receiveEnd = source.indexOf('return <section', receiveStart);
  const receiveFlow = source.slice(receiveStart, receiveEnd);
  assert.ok(receiveStart >= 0 && receiveEnd > receiveStart);
  assert.ok(receiveFlow.indexOf("await call('erp-purchase-receive'") < receiveFlow.indexOf('await readDetail('));
  assert.ok(receiveFlow.indexOf('await readDetail(') < receiveFlow.indexOf('setReceiptRequestId(uid())'));
});

test('dashboard remounts the workspace for business, membership and branch changes', async () => {
  const source = await readFile(new URL('../components/admin/UnifiedEnterpriseDashboard.tsx', root), 'utf8');
  const start = source.indexOf('<PurchaseOrdersWorkspace');
  const mount = source.slice(start, source.indexOf('/>', start) + 2);
  assert.ok(start >= 0);
  assert.match(mount, /key=\{/);
  assert.match(mount, /currentBusiness\.id/);
  assert.match(mount, /supabaseActiveMembershipId/);
  assert.match(mount, /branchId/);
});
