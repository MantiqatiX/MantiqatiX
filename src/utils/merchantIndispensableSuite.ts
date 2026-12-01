import { Business, FunctionalGroupId } from '../types';

// ============================================================================
// 1. DAILY PROFIT & CASH FLOW LEDGER (دفتر الكاشير وصافي الأرباح اليومية)
// ============================================================================

export type LedgerEntryType = 'income_sale' | 'income_service_booking' | 'expense_stock' | 'expense_wages' | 'expense_utilities' | 'expense_other';

export interface DailyLedgerEntry {
  id: string;
  businessId: string;
  date: string; // YYYY-MM-DD
  type: LedgerEntryType;
  titleAr: string;
  amountEgp: number;
  paymentMethod: 'cash' | 'instapay' | 'paymob_card' | 'fawry';
  customerOrVendorName?: string;
  notes?: string;
  timestamp: string;
}

export interface DailyLedgerSummary {
  date: string;
  totalIncomeEgp: number;
  totalExpenseEgp: number;
  netProfitEgp: number;
  profitMarginPercent: number;
  ordersCount: number;
  incomeByPaymentMethod: {
    cash: number;
    instapay: number;
    paymob_card: number;
    fawry: number;
  };
  expensesByCategory: {
    stock: number;
    wages: number;
    utilities: number;
    other: number;
  };
  cashDrawerBalanceEgp: number;
}

export function computeDailyLedgerSummary(entries: DailyLedgerEntry[], targetDate: string): DailyLedgerSummary {
  const dayEntries = entries.filter((e) => e.date === targetDate);
  
  let totalIncomeEgp = 0;
  let totalExpenseEgp = 0;
  let ordersCount = 0;
  
  const incomeByPaymentMethod = {
    cash: 0,
    instapay: 0,
    paymob_card: 0,
    fawry: 0,
  };

  const expensesByCategory = {
    stock: 0,
    wages: 0,
    utilities: 0,
    other: 0,
  };

  for (const entry of dayEntries) {
    if (entry.type === 'income_sale' || entry.type === 'income_service_booking') {
      totalIncomeEgp += entry.amountEgp;
      ordersCount += 1;
      incomeByPaymentMethod[entry.paymentMethod] += entry.amountEgp;
    } else {
      totalExpenseEgp += entry.amountEgp;
      if (entry.type === 'expense_stock') expensesByCategory.stock += entry.amountEgp;
      else if (entry.type === 'expense_wages') expensesByCategory.wages += entry.amountEgp;
      else if (entry.type === 'expense_utilities') expensesByCategory.utilities += entry.amountEgp;
      else expensesByCategory.other += entry.amountEgp;
    }
  }

  const netProfitEgp = totalIncomeEgp - totalExpenseEgp;
  const profitMarginPercent = totalIncomeEgp > 0 ? Number(((netProfitEgp / totalIncomeEgp) * 100).toFixed(1)) : 0;
  const cashDrawerBalanceEgp = incomeByPaymentMethod.cash - (expensesByCategory.wages + expensesByCategory.utilities + expensesByCategory.other);

  return {
    date: targetDate,
    totalIncomeEgp,
    totalExpenseEgp,
    netProfitEgp,
    profitMarginPercent,
    ordersCount,
    incomeByPaymentMethod,
    expensesByCategory,
    cashDrawerBalanceEgp: Math.max(0, cashDrawerBalanceEgp),
  };
}

export function formatDailyClosingReportWhatsAppText(summary: DailyLedgerSummary, businessName: string): string {
  return `📊 *تقرير إغلاق الخزينة والأرباح اليومية — ${businessName}*\n` +
    `🗓 التاريخ: ${summary.date}\n` +
    `-----------------------------------------\n` +
    `💰 إجمالي الإيرادات: ${summary.totalIncomeEgp.toLocaleString('ar-EG')} ج.م\n` +
    `  • مبيعات نقدية (كاش): ${summary.incomeByPaymentMethod.cash.toLocaleString('ar-EG')} ج.م\n` +
    `  • سداد InstaPay الإلكتروني: ${summary.incomeByPaymentMethod.instapay.toLocaleString('ar-EG')} ج.م\n` +
    `  • بطاقات وبوابات Paymob: ${summary.incomeByPaymentMethod.paymob_card.toLocaleString('ar-EG')} ج.م\n` +
    `📉 إجمالي المصروفات: ${summary.totalExpenseEgp.toLocaleString('ar-EG')} ج.م\n` +
    `  • مشتريات وتوريدات: ${summary.expensesByCategory.stock.toLocaleString('ar-EG')} ج.م\n` +
    `  • يوميات وأجور: ${summary.expensesByCategory.wages.toLocaleString('ar-EG')} ج.م\n` +
    `  • فواتير ومصروفات تشغيل: ${summary.expensesByCategory.utilities.toLocaleString('ar-EG')} ج.م\n` +
    `-----------------------------------------\n` +
    `💵 *صافي أرباح اليوم: ${summary.netProfitEgp.toLocaleString('ar-EG')} ج.م* (هامش ربح ${summary.profitMarginPercent}%)\n` +
    `📦 عدد العمليات المنفذة: ${summary.ordersCount}\n` +
    `✨ تم الإنشاء عبر نظام التشغيل الذكي MantiqatiX Enterprise`;
}

// ============================================================================
// 2. CUSTOMER RETENTION & LOYALTY ENGINE (محرك ولاء العملاء وتنبيهات إعادة الشراء)
// ============================================================================

export type CustomerLoyaltyTier = 'bronze' | 'silver' | 'gold' | 'vip_platinum';

export interface CustomerLoyaltyRecord {
  id: string;
  businessId: string;
  customerName: string;
  customerPhone: string;
  tier: CustomerLoyaltyTier;
  pointsBalance: number;       // 1 point per 10 EGP spent
  cashbackWalletEgp: number;   // 5% cashback stored in merchant wallet
  totalOrdersCount: number;
  lifetimeSpendEgp: number;
  lastOrderDate: string;       // YYYY-MM-DD
  daysSinceLastOrder: number;
  status: 'active' | 'at_risk_churn' | 'dormant';
  favoriteServiceOrProduct: string;
  notes?: string;
}

export function evaluateCustomerLoyaltyTier(lifetimeSpendEgp: number): CustomerLoyaltyTier {
  if (lifetimeSpendEgp >= 10000) return 'vip_platinum';
  if (lifetimeSpendEgp >= 5000) return 'gold';
  if (lifetimeSpendEgp >= 1500) return 'silver';
  return 'bronze';
}

export function computeCustomerRetentionAlerts(
  customers: CustomerLoyaltyRecord[],
  daysThreshold = 14
): {
  reorderAlerts: Array<{
    customer: CustomerLoyaltyRecord;
    suggestedCouponCode: string;
    discountPercent: number;
    recommendedMessageAr: string;
    urgency: 'high' | 'medium';
  }>;
  totalAtRiskRevenueEgp: number;
} {
  const reorderAlerts = [];
  let totalAtRiskRevenueEgp = 0;

  for (const customer of customers) {
    if (customer.daysSinceLastOrder >= daysThreshold) {
      const isHighValue = customer.lifetimeSpendEgp >= 3000 || customer.tier === 'vip_platinum';
      const discountPercent = isHighValue ? 20 : 15;
      const suggestedCouponCode = `REORDER${discountPercent}_${customer.customerPhone.slice(-4)}`;
      const urgency: 'high' | 'medium' = customer.daysSinceLastOrder >= 25 ? 'high' : 'medium';

      const recommendedMessageAr = `مرحباً يا فندم 👋 وحشتنا في متجرنا! مر ${customer.daysSinceLastOrder} يوماً على آخر زيارة. لحضرتك رصيد كاش باك بقيمة ${customer.cashbackWalletEgp} ج.م + كود خصم حصري ${discountPercent}% (${suggestedCouponCode}) على طلبك القادم.`;

      reorderAlerts.push({
        customer,
        suggestedCouponCode,
        discountPercent,
        recommendedMessageAr,
        urgency,
      });

      totalAtRiskRevenueEgp += customer.lifetimeSpendEgp;
    }
  }

  return {
    reorderAlerts: reorderAlerts.sort((a, b) => b.customer.lifetimeSpendEgp - a.customer.lifetimeSpendEgp),
    totalAtRiskRevenueEgp,
  };
}

// ============================================================================
// 3. PRINTABLE QR STAND & DIGITAL INVOICE GENERATOR (كارت الـ QR الذكي والفاتورة الإلكترونية)
// ============================================================================

export interface PrintableQrStandConfig {
  businessId: string;
  businessName: string;
  functionalGroupId: FunctionalGroupId;
  headlineAr: string;
  callToActionAr: string;
  tableOrStandNumber?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  storePublicUrl: string;
  accentColor: string;
}

export function generatePrintableQrStandHtml(config: PrintableQrStandConfig): string {
  const qrTarget = encodeURIComponent(config.storePublicUrl);
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${qrTarget}&margin=10`;

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <title>${config.businessName} — ستاند QR الذكي</title>
  <style>
    @page { size: A5; margin: 10mm; }
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; margin: 0; padding: 20px; display: flex; justify-content: center; }
    .stand-card { width: 148mm; min-height: 200mm; background: #ffffff; border: 4px solid ${config.accentColor}; border-radius: 24px; padding: 24px; box-sizing: border-box; text-align: center; box-shadow: 0 10px 25px rgba(0,0,0,0.08); display: flex; flex-direction: column; justify-content: space-between; }
    .badge { display: inline-block; background: ${config.accentColor}; color: #ffffff; font-weight: 900; font-size: 13px; padding: 6px 16px; rounded: 9999px; margin-bottom: 12px; }
    h1 { margin: 8px 0; font-size: 26px; color: #0f172a; font-weight: 900; }
    p.tagline { color: #475569; font-size: 14px; margin: 0 0 16px; }
    .qr-box { background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 20px; padding: 16px; display: inline-block; margin: 12px auto; }
    .qr-img { width: 220px; height: 220px; display: block; margin: 0 auto; }
    .cta-text { font-size: 16px; font-weight: 900; color: #0f172a; margin: 12px 0 6px; }
    .cta-sub { font-size: 12px; color: #64748b; }
    .footer-bar { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 11px; color: #94a3b8; display: flex; justify-content: space-between; align-items: center; }
  </style>
</head>
<body>
  <div class="stand-card">
    <div>
      <div class="badge">امسح الكود بكاميرا الموبايل 📱</div>
      <h1>${config.businessName}</h1>
      <p class="tagline">${config.headlineAr}</p>
    </div>
    <div>
      <div class="qr-box">
        <img class="qr-img" src="${qrApiUrl}" alt="QR Code" />
      </div>
      <div class="cta-text">${config.callToActionAr}</div>
      <div class="cta-sub">تصفح الأسعار • احجز خدماتك • ادفع بإنستا باي • ثبت تطبيق أندرويد</div>
      ${config.tableOrStandNumber ? `<div style="margin-top: 8px; font-weight: bold; color: ${config.accentColor}; font-size: 13px;">طاولة / ستاند رقم: ${config.tableOrStandNumber}</div>` : ''}
    </div>
    <div class="footer-bar">
      <span>منظومة MantiqatiX الرقمية المعتمدة</span>
      <span>0% عمولة • دفع إلكتروني آمن</span>
    </div>
  </div>
</body>
</html>`;
}

// ============================================================================
// 4. B2B CROSS-SUPPLY NETWORK (شبكة التوريدات والأسعار الخاصة بين الأنشطة)
// ============================================================================

export interface B2BWholesaleOffer {
  id: string;
  supplierBusinessId: string;
  supplierBusinessName: string;
  supplierSectorId: FunctionalGroupId;
  governorate: string;
  titleAr: string;
  categoryLabelAr: string;
  unitDescriptionAr: string;
  regularPriceEgp: number;
  merchantB2BPriceEgp: number;
  discountPercentage: number;
  minimumOrderQuantity: string;
  inStock: boolean;
  deliveryTimeHours: number;
  contactWhatsApp: string;
}

export const INITIAL_B2B_SUPPLY_OFFERS: B2BWholesaleOffer[] = [
  {
    id: 'b2b_supp_1',
    supplierBusinessId: 'biz_2',
    supplierBusinessName: 'أسواق ومول البركة لتجارة الجملة والتجزئة',
    supplierSectorId: 'retail',
    governorate: 'الدقهلية',
    titleAr: 'كرتونة زيوت طعام وأرز وسكر مكرر لتوريد المطاعم والفنادق',
    categoryLabelAr: 'مواد غذائية وتوريدات كافيهات ومطاعم',
    unitDescriptionAr: 'كرتونة جملة (12 عبوة)',
    regularPriceEgp: 780,
    merchantB2BPriceEgp: 640,
    discountPercentage: 18,
    minimumOrderQuantity: '5 كراتين',
    inStock: true,
    deliveryTimeHours: 24,
    contactWhatsApp: '201010171770',
  },
  {
    id: 'b2b_supp_2',
    supplierBusinessId: 'biz_mantiqatix_marketing',
    supplierBusinessName: 'وكالة MantiqatiX للتسويق الرقمي والحلول الإعلانية',
    supplierSectorId: 'services',
    governorate: 'الدقهلية',
    titleAr: 'باقة تصميم وطباعة 1000 فلاير كوشيه + استيكرات كاونتر QR ضد الماء',
    categoryLabelAr: 'دعاية وإعلان وتجهيز مطبوعات محلات',
    unitDescriptionAr: 'باقة 1000 كارت + 10 استيكرات مقاومة للحرارة',
    regularPriceEgp: 950,
    merchantB2BPriceEgp: 700,
    discountPercentage: 26,
    minimumOrderQuantity: 'باقة واحدة',
    inStock: true,
    deliveryTimeHours: 48,
    contactWhatsApp: '201010171770',
  },
  {
    id: 'b2b_supp_3',
    supplierBusinessId: 'biz_4',
    supplierBusinessName: 'مجموعة صيدليات الشفاء والعناية الدوائية (خدمة 24 ساعة)',
    supplierSectorId: 'healthcare',
    governorate: 'القاهرة',
    titleAr: 'صناديق إسعافات أولية معتمدة ومطهرات كحولية ومستلزمات تعقيم للمنشآت',
    categoryLabelAr: 'مستلزمات طبية وصحية وتجهيزات شركات',
    unitDescriptionAr: 'صندوق معدني مجهز بالكامل للمصانع والشركات',
    regularPriceEgp: 1200,
    merchantB2BPriceEgp: 950,
    discountPercentage: 21,
    minimumOrderQuantity: 'صندوق واحد',
    inStock: true,
    deliveryTimeHours: 24,
    contactWhatsApp: '201010171770',
  },
  {
    id: 'b2b_supp_4',
    supplierBusinessId: 'biz_tech_1',
    supplierBusinessName: 'تك بايونيرز للبرمجيات والأنظمة السحابية والشبكات',
    supplierSectorId: 'technology_software',
    governorate: 'الدقهلية',
    titleAr: 'طابعة فواتير حرارية بلوتوث + 10 بكرات ورق إيصالات لنظام الكاشير',
    categoryLabelAr: 'أجهزة نقاط بيع وكاشير وإيصالات',
    unitDescriptionAr: 'طابعة حرارية سريعة 80mm + كابل وشاحن',
    regularPriceEgp: 2400,
    merchantB2BPriceEgp: 1850,
    discountPercentage: 23,
    minimumOrderQuantity: 'طابعة واحدة',
    inStock: true,
    deliveryTimeHours: 24,
    contactWhatsApp: '201010171770',
  },
];
