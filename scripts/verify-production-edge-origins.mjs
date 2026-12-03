import assert from 'node:assert/strict';
import fs from 'node:fs';

const expectedOrigin = '"https://mantiqatix.github.io"';
const obsoleteOrigin = 'islamnagy2022-eng.github.io';
const contracts = [
  ['order-create', 'create_order_backend', 'clientIdempotencyKey'],
  ['order-status-update', 'update_order_status_backend', 'auth.getUser'],
  ['payment-intent', 'create_payment_intent_backend', 'PAYMOB_SECRET_KEY'],
  ['catalog-platform-admin', 'const isPlatformAdmin', 'user_memberships'],
];

for (const [name, requiredA, requiredB] of contracts) {
  const path = `supabase/functions/${name}/index.ts`;
  const source = fs.readFileSync(path, 'utf8');
  assert.ok(source.includes(expectedOrigin), name + ': canonical Pages origin must be allowed');
  assert.ok(!source.includes(obsoleteOrigin), name + ': obsolete Pages origin must be removed');
  assert.ok(source.includes('ORIGIN_NOT_ALLOWED'), name + ': untrusted browser origins must be rejected');
  assert.ok(source.includes('auth.getUser') || name === 'catalog-platform-admin', name + ': bearer token must be verified server-side');
  assert.ok(source.includes(requiredA), name + ': required backend contract missing');
  assert.ok(source.includes(requiredB), name + ': required backend contract missing');
  if (name === 'catalog-platform-admin') {
    assert.ok(source.includes('m.permissions?.scope === "PLATFORM" && m.permissions?.full_control === true') &&
      source.includes('&& !m.business_id && !m.branch_id'),
      'Platform admin must require full-control platform membership without business/branch scope');
  }
}

const orderCreate = fs.readFileSync('supabase/functions/order-create/index.ts', 'utf8');
assert.ok(orderCreate.includes('create_order_backend') &&
  orderCreate.includes('priceMap') &&
  orderCreate.includes('clientIdempotencyKey'),
  'Order create must preserve server-authoritative pricing and idempotency');
assert.ok(orderCreate.includes('const tenantId = String(business.tenant_id || "")') &&
  orderCreate.includes('.select("id,tenant_id,status,settings")') &&
  !orderCreate.includes('body.tenantId'),
  'Order create must derive tenant scope from the selected business on the server, not trust or require a public tenant identifier');
assert.ok(orderCreate.includes('x.metadata?.catalog_public?.is_available === true') &&
  orderCreate.includes('x.metadata?.catalog_public?.show_price === true') &&
  orderCreate.includes('CATALOG_ITEM_NOT_PUBLICLY_ORDERABLE'),
  'Production checkout must require both public item availability and explicitly published pricing');
assert.ok(orderCreate.includes('.select("id,tenant_id,status,settings")') &&
  orderCreate.includes('businessSettings.catalog_public_enabled !== true') &&
  orderCreate.includes('PUBLIC_CATALOG_NOT_PUBLISHED') &&
  orderCreate.includes('operationalStatus !== "ACTIVE"') &&
  orderCreate.includes('BUSINESS_NOT_OPERATIONAL'),
  'Production checkout must independently require a publicly published and operational business on the server');



const paymentIntent = fs.readFileSync('supabase/functions/payment-intent/index.ts', 'utf8');
assert.ok(paymentIntent.includes('PAYMOB_SECRET_KEY') &&
  paymentIntent.includes('create_payment_intent_backend') &&
  paymentIntent.includes('pricing_hash') &&
  paymentIntent.includes('pricing_version'),
  'Payment intent must preserve Paymob server configuration and pricing snapshot validation');

const orderRpcHardening = fs.readFileSync('supabase/migrations/20261203_harden_authenticated_order_rpc_public_catalog_guards.sql', 'utf8');
assert.ok(orderRpcHardening.includes('auth.uid() <> p_customer_id') &&
  orderRpcHardening.includes("catalog_public_enabled") &&
  orderRpcHardening.includes("PUBLIC_CATALOG_NOT_PUBLISHED") &&
  orderRpcHardening.includes("BUSINESS_NOT_OPERATIONAL"),
  'Authenticated order RPC must independently require authenticated customer, published catalog, and operational business');
assert.ok(orderRpcHardening.includes("CATALOG_ITEM_NOT_PUBLICLY_AVAILABLE") &&
  orderRpcHardening.includes("CATALOG_ITEM_PRICE_NOT_PUBLIC") &&
  orderRpcHardening.includes("IDEMPOTENCY_KEY_IN_USE"),
  'Authenticated order RPC must enforce public item availability, published price, and idempotency ownership');
assert.ok(orderRpcHardening.includes("'MANTIQATIX_PRODUCTION_PUBLIC_CATALOG'") &&
  !orderRpcHardening.includes("coalesce(p_metadata"),
  'Authenticated order RPC must write server-controlled metadata and ignore caller metadata');
assert.ok(orderRpcHardening.includes("PUBLIC_ITEM_OPTIONS_NOT_PUBLISHED") &&
  orderRpcHardening.includes("INVALID_SERVER_PRICE") &&
  orderRpcHardening.includes("INVALID_DELIVERY_FEE"),
  'Authenticated order RPC must reject unpublished options, negative item prices, and negative delivery fees');
assert.ok(orderCreateAuthContext.includes('PUBLIC_ITEM_OPTIONS_NOT_PUBLISHED'),
  'Production order Edge Function must reject options that the public catalog does not currently expose');

const orderCreateAuthContext = fs.readFileSync('supabase/functions/order-create/index.ts', 'utf8');
assert.ok(orderCreateAuthContext.includes('userClient.rpc("create_order_backend"') &&
  orderCreateAuthContext.includes('Authorization: `Bearer ${token}`') &&
  !orderCreateAuthContext.includes('admin.rpc("create_order_backend"'),
  'Order creation RPC must execute with the already-verified user JWT so auth.uid() matches the customer');
assert.ok(orderCreateAuthContext.includes('REQUEST_TOO_LARGE') &&
  orderCreateAuthContext.includes('customerName.length > 180') &&
  orderCreateAuthContext.includes('customerPhone.length > 40') &&
  orderCreateAuthContext.includes('deliveryAddress.length > 600') &&
  orderCreateAuthContext.includes('NOTES_TOO_LONG'),
  'Order creation must bound request and customer input sizes');
assert.ok(orderCreateAuthContext.includes('if (!branchId || !uuidPattern.test(branchId))') &&
  orderCreateAuthContext.includes('x.metadata?.catalog_public?.show_price === true'),
  'Order creation must require a valid active branch and explicit public availability/pricing');
assert.ok(orderCreateAuthContext.includes('source: "MANTIQATIX_PRODUCTION_PUBLIC_CATALOG"') &&
  !orderCreateAuthContext.includes('body.metadata'),
  'Order metadata must be server-controlled and must not persist arbitrary client-supplied metadata');

const orderStatus = fs.readFileSync('supabase/functions/order-status-update/index.ts', 'utf8');
assert.ok(orderStatus.includes('userClient.rpc("update_order_status_backend"') &&
  orderStatus.includes('Authorization:`Bearer ${token}`') &&
  !orderStatus.includes('admin.rpc("update_order_status_backend"'),
  'Order status RPC must execute with the already-verified user JWT so auth.uid() matches the actor');
assert.ok(orderStatus.includes('REQUEST_TOO_LARGE') &&
  orderStatus.includes('INVALID_ORDER_ID') &&
  orderStatus.includes('INVALID_ORDER_STATUS') &&
  orderStatus.includes('REASON_TOO_LONG') &&
  orderStatus.includes('allowedStatuses'),
  'Order status Edge Function must bound payload size, order identity, transition value, and reason text before the database call');

const orderGrants = fs.readFileSync('supabase/migrations/20261203_grant_authenticated_order_backend_rpcs.sql', 'utf8');
assert.ok(orderGrants.includes('TO authenticated') &&
  orderGrants.includes('FROM PUBLIC, anon') &&
  orderGrants.includes('create_order_backend') &&
  orderGrants.includes('update_order_status_backend'),
  'Only authenticated users may execute the self-authorizing order RPCs; PUBLIC and anon remain revoked');

console.log('PRODUCTION_EDGE_CORS=PASS; current Pages origin allowed, obsolete origin rejected, Auth and order/payment backend contracts retained');
