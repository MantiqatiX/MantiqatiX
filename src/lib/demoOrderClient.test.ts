import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDemoOrderRequest,
  buildDemoOrderWhatsAppUrl,
  parseDemoOrderConfirmation,
} from './demoOrderClient';

const businessId = '11111111-1111-4111-8111-111111111111';
const branchId = '22222222-2222-4222-8222-222222222222';
const productId = '33333333-3333-4333-8333-333333333333';
const customer = {
  customerName: 'عميل تجريبي',
  customerPhone: '01000000000',
  customerAddress: 'طنطا',
  deliveryNotes: 'اتصل قبل الوصول',
  paymentMethod: 'cod' as const,
};
const cartItems = [{
  product: {
    id: productId,
    businessId,
    name: 'منتج تجريبي',
    category: 'عام',
    type: 'product' as const,
    price: 100,
    description: '',
    imageUrl: '',
    isAvailable: true,
  },
  quantity: 2,
}];

test('builds a scoped DEMO order payload without using browser prices', () => {
  const result = buildDemoOrderRequest({
    businessId,
    branchId,
    customer,
    cartItems,
    clientIdempotencyKey: 'demo-order-request-123',
  });
  assert.equal(result.success, true);
  assert.equal(result.payload?.businessId, businessId);
  assert.equal(result.payload?.branchId, branchId);
  assert.deepEqual(result.payload?.items, [{
    catalogItemId: productId,
    quantity: 2,
    selectedOptionIds: [],
  }]);
  assert.equal('unitPrice' in (result.payload?.items[0] || {}), false);
});

test('rejects wrong business, non-public or non-UUID item IDs', () => {
  const base = { businessId, branchId, customer, cartItems, clientIdempotencyKey: 'demo-order-request-123' };
  assert.equal(buildDemoOrderRequest({ ...base, cartItems: [{ ...cartItems[0], product: { ...cartItems[0].product, businessId: 'OTHER' } }] }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, cartItems: [{ ...cartItems[0], product: { ...cartItems[0].product, isAvailable: false } }] }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, cartItems: [{ ...cartItems[0], product: { ...cartItems[0].product, id: productId + '__variant' } }] }).success, false);
});

test('rejects invalid scope, quantities and oversized requests', () => {
  const base = { businessId, branchId, customer, cartItems, clientIdempotencyKey: 'demo-order-request-123' };
  assert.equal(buildDemoOrderRequest({ ...base, branchId: 'not-a-uuid' }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, cartItems: [{ ...cartItems[0], quantity: 0 }] }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, cartItems: [{ ...cartItems[0], quantity: 1.5 }] }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, cartItems: [] }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, clientIdempotencyKey: 'x' }).success, false);
});

test('blocks Paymob and customer details outside the backend contract', () => {
  const base = { businessId, branchId, customer, cartItems, clientIdempotencyKey: 'demo-order-request-123' };
  assert.equal(buildDemoOrderRequest({ ...base, customer: { ...customer, paymentMethod: 'paymob' } }).error, 'DEMO_ORDER_ONLINE_PAYMENT_DISABLED');
  assert.equal(buildDemoOrderRequest({ ...base, customer: { ...customer, customerName: '' } }).success, false);
  assert.equal(buildDemoOrderRequest({ ...base, customer: { ...customer, customerPhone: 'x'.repeat(33) } }).success, false);
});

test('accepts the backend order id and authoritative total only from an ok response', () => {
  const result = parseDemoOrderConfirmation({
    ok: true,
    order: { id: '44444444-4444-4444-8444-444444444444', total_amount: '210.50', currency: 'EGP', idempotent: false },
  });
  assert.deepEqual(result, {
    orderId: '44444444-4444-4444-8444-444444444444',
    totalAmount: 210.5,
    currency: 'EGP',
    isIdempotentReplay: false,
  });
  assert.equal(parseDemoOrderConfirmation({ ok: false, order: { id: 'x', total_amount: 10 } }), null);
  assert.equal(parseDemoOrderConfirmation({ ok: true, order: { id: 'x', total_amount: 10 } }), null);
});

test('builds WhatsApp message using server total, never browser unit prices', () => {
  const url = buildDemoOrderWhatsAppUrl({
    ownerPhone: '+20 100 000 0000',
    businessName: 'نشاط تجريبي',
    orderId: '44444444-4444-4444-8444-444444444444',
    customer,
    totalAmount: 210.5,
    currency: 'EGP',
  });
  assert.ok(url.startsWith('https://wa.me/201000000000?text='));
  assert.ok(decodeURIComponent(url).includes('210.50 EGP'));
  assert.ok(decodeURIComponent(url).includes('لم يتم تحصيل أي مبلغ إلكتروني.'));
  assert.equal(buildDemoOrderWhatsAppUrl({
    ownerPhone: '',
    businessName: 'نشاط',
    orderId: '44444444-4444-4444-8444-444444444444',
    customer,
    totalAmount: 10,
    currency: 'EGP',
  }), '');
});
