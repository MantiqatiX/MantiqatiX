import assert from 'node:assert/strict';
import fs from 'node:fs';

const expectedOrigin = '"https://mantiqatix.github.io"';
const obsoleteOrigin = 'islamnagy2022-eng.github.io';
const contracts = [
  ['order-create', 'create_order_backend', 'clientIdempotencyKey'],
  ['order-status-update', 'update_order_status_backend', 'auth.getUser'],
  ['payment-intent', 'create_payment_intent_backend', 'PAYMOB_SECRET_KEY'],
  ['catalog-platform-admin', 'platform_role_assignments', 'user_memberships'],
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
}

const orderCreate = fs.readFileSync('supabase/functions/order-create/index.ts', 'utf8');
assert.ok(orderCreate.includes('create_order_backend') &&
  orderCreate.includes('priceMap') &&
  orderCreate.includes('clientIdempotencyKey'),
  'Order create must preserve server-authoritative pricing and idempotency');

const paymentIntent = fs.readFileSync('supabase/functions/payment-intent/index.ts', 'utf8');
assert.ok(paymentIntent.includes('PAYMOB_SECRET_KEY') &&
  paymentIntent.includes('create_payment_intent_backend') &&
  paymentIntent.includes('pricing_hash') &&
  paymentIntent.includes('pricing_version'),
  'Payment intent must preserve Paymob server configuration and pricing snapshot validation');

console.log('PRODUCTION_EDGE_CORS=PASS; current Pages origin allowed, obsolete origin rejected, Auth and order/payment backend contracts retained');
