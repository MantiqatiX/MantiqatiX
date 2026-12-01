import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLivePlatformOrder,
  advanceOrderFulfillmentStatus,
  filterOrdersForActor,
  createInitialSeedLiveOrders,
  computeOperationalReadinessScore,
  calculateFlexibleOrderCommission,
  normalizeBusinessCommissionAndSubscription,
  deductOrderCommissionFromMerchantWallet,
} from './liveOrderFulfillmentEngine';
import { INITIAL_BUSINESSES, INITIAL_PRODUCTS, INITIAL_SUBSCRIBERS } from '../data/seedData';
import { ADMIN_MAIN_WALLET_ID, createInitialPlatformWallets } from './rules';

test('createLivePlatformOrder creates an order with 0% commission by default and secured in-app dispatch when business has no phone', () => {
  const biz = {
    ...INITIAL_BUSINESSES[0],
    ownerWhatsApp: '',
    adminApprovedPhone: false,
  };
  const prod = INITIAL_PRODUCTS[0];
  const order = createLivePlatformOrder({
    business: biz,
    cartItems: [{ product: prod, quantity: 2 }],
    customerName: 'عميل تجريبي',
    customerPhone: '01098765432',
    customerAddress: 'المنصورة - شارع الجمهورية',
    paymentMethod: 'cod',
  });

  assert.equal(order.businessId, biz.id);
  assert.equal(order.platformCommissionEgp, 0);
  assert.equal(order.walletCommissionDeducted, false);
  assert.equal(order.subtotalEgp, prod.price * 2);
  assert.equal(order.totalPaidEgp, prod.price * 2);
  assert.equal(order.directDispatchMode, 'in_app_secured_until_admin_phone');
  assert.equal(order.fulfillmentStatus, 'new');
  assert.equal(order.paymentStatus, 'cod_pending');
  assert.ok(order.orderNumber.startsWith('MX-2026-'));
});

test('Default policy for everyone is ALL ZERO (0 commission & 0 subscription) until Admin configures it', () => {
  for (const biz of INITIAL_BUSINESSES) {
    assert.equal(biz.commissionPerOrder, 0);
    assert.equal(biz.commissionFixed, 0);
    assert.equal(biz.commissionFixedPerItem, 0);
    assert.equal(biz.commissionPercentage, 0);
    assert.equal(biz.commissionPercentagePerItem, 0);
    assert.equal(biz.monthlySubscriptionFee, 0);
    assert.equal(biz.adminConfiguredPricing, false);
  }

  const normalizedDefault = normalizeBusinessCommissionAndSubscription({
    id: 'biz_new',
    name: 'نشاط جديد',
  });
  assert.equal(normalizedDefault.commissionPerOrder, 0);
  assert.equal(normalizedDefault.commissionFixedPerItem, 0);
  assert.equal(normalizedDefault.commissionPercentage, 0);
  assert.equal(normalizedDefault.commissionPercentagePerItem, 0);
  assert.equal(normalizedDefault.monthlySubscriptionFee, 0);
  assert.equal(normalizedDefault.adminConfiguredPricing, false);

  // When Admin explicitly configures commission or subscription, values are preserved
  const adminConfigured = normalizeBusinessCommissionAndSubscription({
    id: 'biz_admin_set',
    commissionType: 'fixed_per_item',
    commissionFixedPerItem: 12,
    monthlySubscriptionFee: 300,
    adminConfiguredPricing: true,
  });
  assert.equal(adminConfigured.commissionType, 'fixed_per_item');
  assert.equal(adminConfigured.commissionFixedPerItem, 12);
  assert.equal(adminConfigured.monthlySubscriptionFee, 300);
  assert.equal(adminConfigured.adminConfiguredPricing, true);
});

test('calculateFlexibleOrderCommission accurately calculates all 4 commission modes (fixed/percentage on order or item)', () => {
  const sampleItems = [
    { quantity: 2, unitPrice: 150, total: 300 },
    { quantity: 1, unitPrice: 200, total: 200 },
  ]; // total 3 pieces, subtotal = 500 EGP

  // 1. Default All-Zero
  const zeroRes = calculateFlexibleOrderCommission(
    { commissionType: 'subscription_only', adminConfiguredPricing: false },
    sampleItems,
    500
  );
  assert.equal(zeroRes.totalCommissionEgp, 0);
  assert.equal(zeroRes.merchantNetRevenueEgp, 500);
  assert.equal(zeroRes.isZeroDefault, true);

  // 2. Fixed amount per Order (رقم ثابت على الأوردر)
  const fixedOrderRes = calculateFlexibleOrderCommission(
    {
      commissionType: 'fixed_per_order',
      commissionPerOrder: 25,
      adminConfiguredPricing: true,
    },
    sampleItems,
    500
  );
  assert.equal(fixedOrderRes.totalCommissionEgp, 25);
  assert.equal(fixedOrderRes.merchantNetRevenueEgp, 475);
  assert.ok(fixedOrderRes.formulaLabelAr.includes('مبلغ ثابت على الأوردر'));

  // 3. Fixed amount per Item/Piece (رقم ثابت على القطعة)
  const fixedItemRes = calculateFlexibleOrderCommission(
    {
      commissionType: 'fixed_per_item',
      commissionFixedPerItem: 10,
      adminConfiguredPricing: true,
    },
    sampleItems,
    500
  );
  // 3 pieces * 10 EGP = 30 EGP
  assert.equal(fixedItemRes.totalItemsQuantity, 3);
  assert.equal(fixedItemRes.totalCommissionEgp, 30);
  assert.deepEqual(fixedItemRes.perItemCommissions, [20, 10]);
  assert.equal(fixedItemRes.merchantNetRevenueEgp, 470);

  // 4. Percentage per Order (نسبة مئوية على الأوردر)
  const pctOrderRes = calculateFlexibleOrderCommission(
    {
      commissionType: 'percentage_per_order',
      commissionPercentage: 8,
      adminConfiguredPricing: true,
    },
    sampleItems,
    500
  );
  // 8% of 500 EGP = 40 EGP
  assert.equal(pctOrderRes.totalCommissionEgp, 40);
  assert.equal(pctOrderRes.merchantNetRevenueEgp, 460);

  // 5. Percentage per Item/Piece (نسبة مئوية على القطعة)
  const pctItemRes = calculateFlexibleOrderCommission(
    {
      commissionType: 'percentage_per_item',
      commissionPercentagePerItem: 5,
      adminConfiguredPricing: true,
    },
    sampleItems,
    500
  );
  // Item 1: 150 * 5% * 2 = 15 EGP; Item 2: 200 * 5% * 1 = 10 EGP -> Total = 25 EGP
  assert.deepEqual(pctItemRes.perItemCommissions, [15, 10]);
  assert.equal(pctItemRes.totalCommissionEgp, 25);
  assert.equal(pctItemRes.merchantNetRevenueEgp, 475);
});

test('deductOrderCommissionFromMerchantWallet automatically deducts calculated commission from merchant wallet and credits platform wallet', () => {
  const biz = {
    ...INITIAL_BUSINESSES[0],
    commissionType: 'fixed_per_item' as const,
    commissionFixedPerItem: 15,
    adminConfiguredPricing: true,
  };
  const prod = INITIAL_PRODUCTS[0];
  const order = createLivePlatformOrder({
    business: biz,
    cartItems: [{ product: prod, quantity: 3 }],
    customerName: 'عميل فعلي',
    customerPhone: '01012345678',
    paymentMethod: 'cod',
  });

  // 3 items * 15 EGP = 45 EGP commission
  assert.equal(order.platformCommissionEgp, 45);
  assert.equal(order.walletCommissionDeducted, true);

  const wallets = createInitialPlatformWallets([biz], INITIAL_SUBSCRIBERS.slice(0, 1));
  const merchWalletBefore = wallets.find((w) => w.ownerType === 'business' && w.ownerId === biz.id)!;
  const adminWalletBefore = wallets.find((w) => w.id === ADMIN_MAIN_WALLET_ID)!;
  const subBefore = { ...INITIAL_SUBSCRIBERS[0], businessId: biz.id, walletBalance: 1000 };

  const deduction = deductOrderCommissionFromMerchantWallet({
    business: biz,
    orderNumber: order.orderNumber,
    orderId: order.id,
    commissionEgp: order.platformCommissionEgp,
    commissionFormulaAr: order.commissionFormulaAr || '',
    wallets,
    subscribers: [subBefore],
  });

  assert.equal(deduction.deducted, true);
  assert.equal(deduction.amountDeductedEgp, 45);
  assert.equal(
    deduction.updatedMerchantWallet?.availableBalance,
    merchWalletBefore.availableBalance - 45
  );
  assert.equal(
    deduction.updatedAdminWallet?.availableBalance,
    adminWalletBefore.availableBalance + 45
  );
  assert.equal(deduction.merchantTransaction?.type, 'commission_deduction');
  assert.equal(deduction.merchantTransaction?.amount, 45);
  assert.equal(deduction.updatedSubscribers?.[0].walletBalance, 955);
});

test('advanceOrderFulfillmentStatus transitions status and marks delivered orders as paid', () => {
  const biz = INITIAL_BUSINESSES[0];
  const prod = INITIAL_PRODUCTS[0];
  const order = createLivePlatformOrder({
    business: biz,
    cartItems: [{ product: prod, quantity: 1 }],
    customerName: 'عميل تجريبي',
    customerPhone: '01098765432',
    paymentMethod: 'cod',
  });

  const preparing = advanceOrderFulfillmentStatus(order, 'preparing');
  assert.equal(preparing.fulfillmentStatus, 'preparing');
  assert.equal(preparing.paymentStatus, 'cod_pending');

  const delivered = advanceOrderFulfillmentStatus(preparing, 'delivered');
  assert.equal(delivered.fulfillmentStatus, 'delivered');
  assert.equal(delivered.paymentStatus, 'paid');
});

test('filterOrdersForActor isolates subscriber orders strictly to their own businessId', () => {
  const orders = createInitialSeedLiveOrders(INITIAL_BUSINESSES, INITIAL_PRODUCTS);
  assert.ok(orders.length >= 4);

  const firstBizId = INITIAL_BUSINESSES[0].id;
  const merchantOrders = filterOrdersForActor(orders, {
    role: 'subscriber',
    businessId: firstBizId,
  });
  assert.ok(merchantOrders.length >= 1);
  assert.ok(merchantOrders.every((o) => o.businessId === firstBizId));

  const adminOrders = filterOrdersForActor(orders, { role: 'admin' });
  assert.equal(adminOrders.length, orders.length);
});

test('computeOperationalReadinessScore returns 100% readiness across all 6 core operational checks', () => {
  const orders = createInitialSeedLiveOrders(INITIAL_BUSINESSES, INITIAL_PRODUCTS);
  const report = computeOperationalReadinessScore({
    businesses: INITIAL_BUSINESSES,
    products: INITIAL_PRODUCTS,
    liveOrders: orders,
  });

  assert.equal(report.overallScorePercent, 100);
  assert.equal(report.isFullyReadyForOperation, true);
  assert.equal(report.checks.length, 6);
  assert.ok(report.checks.every((c) => c.status === 'ready'));
});
