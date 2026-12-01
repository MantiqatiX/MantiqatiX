import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDailyLedgerSummary,
  formatDailyClosingReportWhatsAppText,
  evaluateCustomerLoyaltyTier,
  computeCustomerRetentionAlerts,
  generatePrintableQrStandHtml,
  INITIAL_B2B_SUPPLY_OFFERS,
  DailyLedgerEntry,
  CustomerLoyaltyRecord,
} from './merchantIndispensableSuite';

test('computeDailyLedgerSummary correctly aggregates income, expenses, and profit margin', () => {
  const entries: DailyLedgerEntry[] = [
    {
      id: 'e1',
      businessId: 'biz_1',
      date: '2026-11-08',
      type: 'income_sale',
      titleAr: 'طلب مأكولات عائلي',
      amountEgp: 1200,
      paymentMethod: 'instapay',
      timestamp: '2026-11-08T12:00:00Z',
    },
    {
      id: 'e2',
      businessId: 'biz_1',
      date: '2026-11-08',
      type: 'income_sale',
      titleAr: 'مبيعات كاش بالصالة',
      amountEgp: 800,
      paymentMethod: 'cash',
      timestamp: '2026-11-08T14:00:00Z',
    },
    {
      id: 'e3',
      businessId: 'biz_1',
      date: '2026-11-08',
      type: 'expense_stock',
      titleAr: 'شراء لحوم وخضروات طازجة',
      amountEgp: 900,
      paymentMethod: 'cash',
      timestamp: '2026-11-08T10:00:00Z',
    },
    {
      id: 'e4',
      businessId: 'biz_1',
      date: '2026-11-08',
      type: 'expense_wages',
      titleAr: 'يوميات عمال المطبخ',
      amountEgp: 300,
      paymentMethod: 'cash',
      timestamp: '2026-11-08T22:00:00Z',
    },
    {
      id: 'e5',
      businessId: 'biz_1',
      date: '2026-11-07', // Different day
      type: 'income_sale',
      titleAr: 'طلب قديم',
      amountEgp: 500,
      paymentMethod: 'cash',
      timestamp: '2026-11-07T12:00:00Z',
    },
  ];

  const summary = computeDailyLedgerSummary(entries, '2026-11-08');

  assert.equal(summary.totalIncomeEgp, 2000);
  assert.equal(summary.totalExpenseEgp, 1200);
  assert.equal(summary.netProfitEgp, 800);
  assert.equal(summary.profitMarginPercent, 40); // 800 / 2000 * 100
  assert.equal(summary.ordersCount, 2);
  assert.equal(summary.incomeByPaymentMethod.instapay, 1200);
  assert.equal(summary.incomeByPaymentMethod.cash, 800);
  assert.equal(summary.expensesByCategory.stock, 900);
  assert.equal(summary.expensesByCategory.wages, 300);
});

test('formatDailyClosingReportWhatsAppText generates valid formatted report', () => {
  const summary = {
    date: '2026-11-08',
    totalIncomeEgp: 3500,
    totalExpenseEgp: 1500,
    netProfitEgp: 2000,
    profitMarginPercent: 57.1,
    ordersCount: 8,
    incomeByPaymentMethod: {
      cash: 1500,
      instapay: 1500,
      paymob_card: 500,
      fawry: 0,
    },
    expensesByCategory: {
      stock: 1000,
      wages: 300,
      utilities: 200,
      other: 0,
    },
    cashDrawerBalanceEgp: 1000,
  };

  const text = formatDailyClosingReportWhatsAppText(summary, 'مشويات قصر النيل');
  assert.ok(text.includes('مشويات قصر النيل'));
  assert.ok(text.includes('صافي أرباح اليوم'));
  assert.ok(text.includes('InstaPay'));
  assert.ok(text.includes('MantiqatiX Enterprise'));
});

test('evaluateCustomerLoyaltyTier assigns proper tiers based on lifetime spend', () => {
  assert.equal(evaluateCustomerLoyaltyTier(500), 'bronze');
  assert.equal(evaluateCustomerLoyaltyTier(1500), 'silver');
  assert.equal(evaluateCustomerLoyaltyTier(6000), 'gold');
  assert.equal(evaluateCustomerLoyaltyTier(15000), 'vip_platinum');
});

test('computeCustomerRetentionAlerts flags at-risk customers and proposes personalized re-order incentives', () => {
  const customers: CustomerLoyaltyRecord[] = [
    {
      id: 'c1',
      businessId: 'biz_1',
      customerName: 'م. أحمد الشربيني',
      customerPhone: '01012345678',
      tier: 'vip_platinum',
      pointsBalance: 450,
      cashbackWalletEgp: 250,
      totalOrdersCount: 12,
      lifetimeSpendEgp: 12500,
      lastOrderDate: '2026-10-15',
      daysSinceLastOrder: 24,
      status: 'at_risk_churn',
      favoriteServiceOrProduct: 'وجبة عائلية مشويات VIP',
    },
    {
      id: 'c2',
      businessId: 'biz_1',
      customerName: 'أ. سارة إبراهيم',
      customerPhone: '01298765432',
      tier: 'silver',
      pointsBalance: 60,
      cashbackWalletEgp: 40,
      totalOrdersCount: 2,
      lifetimeSpendEgp: 1600,
      lastOrderDate: '2026-11-06',
      daysSinceLastOrder: 2,
      status: 'active',
      favoriteServiceOrProduct: 'طاجن ورق عنب بالكوارع',
    },
  ];

  const alerts = computeCustomerRetentionAlerts(customers, 14);
  assert.equal(alerts.reorderAlerts.length, 1);
  assert.equal(alerts.reorderAlerts[0].customer.customerName, 'م. أحمد الشربيني');
  assert.equal(alerts.reorderAlerts[0].discountPercent, 20); // VIP gets 20%
  assert.ok(alerts.reorderAlerts[0].suggestedCouponCode.includes('5678'));
  assert.equal(alerts.totalAtRiskRevenueEgp, 12500);
});

test('generatePrintableQrStandHtml contains QR code image url and business metadata', () => {
  const html = generatePrintableQrStandHtml({
    businessId: 'biz_1',
    businessName: 'كافيه الأفق',
    functionalGroupId: 'dining',
    headlineAr: 'القهوة المختصة والحلويات الفاخرة',
    callToActionAr: 'امسح الكود لطلب مشروبك مباشرة على طاولتك',
    tableOrStandNumber: '7',
    storePublicUrl: 'https://mantiqatix.com/store/biz_1',
    accentColor: '#10b981',
  });

  assert.ok(html.includes('كافيه الأفق'));
  assert.ok(html.includes('api.qrserver.com'));
  assert.ok(html.includes('طاولة / ستاند رقم: 7'));
  assert.ok(html.includes('0% عمولة'));
});

test('INITIAL_B2B_SUPPLY_OFFERS contains cross-sector wholesale supplies with discounts', () => {
  assert.ok(INITIAL_B2B_SUPPLY_OFFERS.length >= 4);
  for (const offer of INITIAL_B2B_SUPPLY_OFFERS) {
    assert.ok(offer.merchantB2BPriceEgp < offer.regularPriceEgp);
    assert.ok(offer.discountPercentage > 10);
    assert.ok(offer.contactWhatsApp.length >= 10);
  }
});
