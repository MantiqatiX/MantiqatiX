import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePaymobHmacSignature,
  verifyPaymobWebhookSignature,
  createPaymobIntentionRecord,
  applyConfirmedPaymobWebhookToState,
  evaluateBusinessBillingCycle,
  runAutomatedBillingSweep,
} from './billingEngine';
import { INITIAL_BUSINESSES, INITIAL_SUBSCRIBERS } from '../data/seedData';
import { createInitialPlatformWallets } from './rules';

test('Paymob HMAC signature generation and verification validates authentic webhooks and rejects tampered payloads', () => {
  const payload = {
    merchantOrderId: 'MX-ORD-1001',
    amountCents: 50000,
    currency: 'EGP',
    success: true,
    transactionRef: 'PMB-EG-778899',
  };
  const secret = 'test_paymob_hmac_secret';

  const sig = computePaymobHmacSignature(payload, secret);
  assert.ok(sig.startsWith('hmac_sha512_'));
  assert.equal(verifyPaymobWebhookSignature(payload, sig, secret), true);

  // Tamper with amountCents
  assert.equal(
    verifyPaymobWebhookSignature({ ...payload, amountCents: 100 }, sig, secret),
    false
  );
  // Tamper with secret
  assert.equal(verifyPaymobWebhookSignature(payload, sig, 'wrong_secret'), false);
});

test('applyConfirmedPaymobWebhookToState renews business subscription, unfreezes business, advances due date +30 days, and enforces 0% sales commission', () => {
  const sampleBiz = {
    ...INITIAL_BUSINESSES[0],
    isFrozen: true,
    paymentStatus: 'frozen' as const,
    overdueDaysCount: 8,
    monthlySubscriptionFee: 500,
    paymentDueDate: '2026-03-01',
  };
  const wallets = createInitialPlatformWallets([sampleBiz], INITIAL_SUBSCRIBERS.slice(0, 1));
  const intention = createPaymobIntentionRecord({
    purpose: 'subscription_renewal',
    businessId: sampleBiz.id,
    businessName: sampleBiz.name,
    customerName: 'أحمد طارق',
    customerPhone: '01010171770',
    amountEgp: 500,
    channel: 'card',
  });

  const res = applyConfirmedPaymobWebhookToState(
    {
      businesses: [sampleBiz],
      wallets,
      walletTransactions: [],
      paymentIntents: [intention],
    },
    intention.id,
    '2026-03-10'
  );

  assert.equal(res.success, true);
  assert.equal(res.updatedIntention?.status, 'paid');
  assert.equal(res.updatedBusiness?.isFrozen, false);
  assert.equal(res.updatedBusiness?.paymentStatus, 'paid');
  assert.equal(res.updatedBusiness?.overdueDaysCount, 0);
  assert.equal(res.updatedBusiness?.paymentDueDate, '2026-04-09');
  assert.equal(res.updatedBusiness?.commissionPercentage, 0);
  assert.equal(res.newTransaction?.amount, 500);
});

test('evaluateBusinessBillingCycle detects due_soon_reminder (<= 3 days), grace_period_warning (1-5 days), and frozen_overdue (> 5 days)', () => {
  const baseBiz = {
    ...INITIAL_BUSINESSES[1],
    subscriptionTier: 'regular' as const,
    monthlySubscriptionFee: 500,
    isFrozen: false,
    overdueDaysCount: 0,
  };

  // 1. Due in 2 days -> due_soon_reminder
  const dueSoon = evaluateBusinessBillingCycle(
    { ...baseBiz, paymentDueDate: '2026-03-12' },
    '2026-03-10'
  );
  assert.equal(dueSoon.billingState, 'due_soon_reminder');
  assert.equal(dueSoon.daysUntilDue, 2);

  // 2. Overdue by 3 days -> grace_period_warning (2 days left)
  const grace = evaluateBusinessBillingCycle(
    { ...baseBiz, paymentDueDate: '2026-03-07' },
    '2026-03-10'
  );
  assert.equal(grace.billingState, 'grace_period_warning');
  assert.equal(grace.overdueDays, 3);
  assert.equal(grace.graceRemainingDays, 2);
  assert.equal(grace.isFrozen, false);

  // 3. Overdue by 7 days -> frozen_overdue
  const frozen = evaluateBusinessBillingCycle(
    { ...baseBiz, paymentDueDate: '2026-03-03' },
    '2026-03-10'
  );
  assert.equal(frozen.billingState, 'frozen_overdue');
  assert.equal(frozen.isFrozen, true);
});

test('runAutomatedBillingSweep auto-renews businesses with autoRenewEnabled when wallet balance is sufficient', () => {
  const dueBiz = {
    ...INITIAL_BUSINESSES[0],
    subscriptionTier: 'regular' as const,
    monthlySubscriptionFee: 500,
    paymentDueDate: '2026-03-08', // 2 days overdue
    overdueDaysCount: 2,
    isFrozen: false,
  };
  const wallets = createInitialPlatformWallets([dueBiz], INITIAL_SUBSCRIBERS.slice(0, 1));
  // Ensure business wallet has 2000 EGP
  wallets[1].availableBalance = 2000;

  const sweep = runAutomatedBillingSweep({
    businesses: [dueBiz],
    wallets,
    referenceDateStr: '2026-03-10',
    autoRenewEnabledBusinessIds: [dueBiz.id],
  });

  assert.equal(sweep.autoRenewedFromWalletCount, 1);
  assert.equal(sweep.activePaidCount, 1);
  assert.equal(sweep.updatedBusinesses[0].paymentStatus, 'paid');
  assert.equal(sweep.updatedBusinesses[0].overdueDaysCount, 0);
  assert.equal(sweep.updatedWallets[1].availableBalance, 1500);
});
