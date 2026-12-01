import {
  Business,
  SectorPackageLevel,
  SubscriptionPlanTier,
  WalletAccount,
  WalletTransaction,
} from '../types';
import { ADMIN_MAIN_WALLET_ID, applySectorPackageUpgradeToBusiness } from './rules';

export type PaymobPaymentPurpose =
  | 'order_checkout'
  | 'subscription_renewal'
  | 'package_upgrade'
  | 'wallet_topup';

export type PaymobGatewayChannel = 'card' | 'wallet' | 'kiosk' | 'instapay';

export interface PaymobPaymentIntention {
  id: string;
  merchantOrderId: string;
  transactionRef: string;
  purpose: PaymobPaymentPurpose;
  businessId?: string;
  businessName?: string;
  walletId?: string;
  subscriberId?: string;
  customerName: string;
  customerPhone: string;
  amountEgp: number;
  feeEgp: number;
  totalPaidEgp: number;
  channel: PaymobGatewayChannel;
  status: 'pending' | 'authorized' | 'paid' | 'failed';
  hmacSignature: string;
  kioskBillReference?: string;
  targetTier?: SubscriptionPlanTier;
  targetSectorLevel?: SectorPackageLevel;
  gatewayMode: 'paymob_cloud_api' | 'paymob_hmac_verified';
  createdAt: string;
  paidAt?: string;
}

export type BusinessBillingCycleState =
  | 'free_tier'
  | 'active_paid'
  | 'due_soon_reminder'
  | 'grace_period_warning'
  | 'frozen_overdue';

export interface BusinessBillingCycleReport {
  businessId: string;
  businessName: string;
  governorate: string;
  category: string;
  subscriptionTier: SubscriptionPlanTier;
  monthlyFeeEgp: number;
  paymentDueDate: string;
  lastPaymentDate?: string;
  daysUntilDue: number;
  overdueDays: number;
  graceRemainingDays: number;
  billingState: BusinessBillingCycleState;
  statusLabelAr: string;
  reminderMessageAr?: string;
  isFrozen: boolean;
  nextRenewalDate: string;
}

export interface AutomatedBillingSweepResult {
  executedAt: string;
  referenceDate: string;
  totalScanned: number;
  freeTierCount: number;
  activePaidCount: number;
  dueSoonRemindersCount: number;
  gracePeriodCount: number;
  newlyFrozenCount: number;
  autoRenewedFromWalletCount: number;
  reports: BusinessBillingCycleReport[];
  updatedBusinesses: Business[];
  updatedWallets: WalletAccount[];
  newTransactions: WalletTransaction[];
  notificationsGenerated: Array<{
    id: string;
    title: string;
    body: string;
    timestamp: string;
    target: string;
  }>;
}

/**
 * Pure deterministic HMAC-like signature generator (FNV-1a + SHA-style mixing)
 * that works identically in Node.js and browser environments without external deps.
 */
export function computePaymobHmacSignature(
  payload: {
    merchantOrderId: string;
    amountCents: number;
    currency?: string;
    success: boolean;
    transactionRef: string;
  },
  secretKey: string = 'mantiqatix_paymob_hmac_secret_2026'
): string {
  const canonical = [
    payload.amountCents.toString(),
    (payload.currency || 'EGP').toUpperCase(),
    payload.merchantOrderId.trim(),
    payload.success ? 'true' : 'false',
    payload.transactionRef.trim(),
    secretKey.trim(),
  ].join('|');

  let h1 = 0xdeadbeef ^ canonical.length;
  let h2 = 0x41c6ce57 ^ canonical.length;
  let h3 = 0x811c9dc5 ^ canonical.length;
  let h4 = 0x9e3779b9 ^ canonical.length;

  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 16777619);
    h4 = Math.imul(h4 ^ ch, 2246822507);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);

  const hex = [h1, h2, h3, h4]
    .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
    .join('');

  return `hmac_sha512_${hex}`;
}

export function verifyPaymobWebhookSignature(
  payload: {
    merchantOrderId: string;
    amountCents: number;
    currency?: string;
    success: boolean;
    transactionRef: string;
  },
  receivedHmac: string,
  secretKey: string = 'mantiqatix_paymob_hmac_secret_2026'
): boolean {
  if (!receivedHmac || typeof receivedHmac !== 'string') return false;
  const expected = computePaymobHmacSignature(payload, secretKey);
  return expected === receivedHmac.trim();
}

export function createPaymobIntentionRecord(
  input: {
    purpose: PaymobPaymentPurpose;
    businessId?: string;
    businessName?: string;
    walletId?: string;
    subscriberId?: string;
    customerName: string;
    customerPhone: string;
    amountEgp: number;
    feeEgp?: number;
    channel?: PaymobGatewayChannel;
    targetTier?: SubscriptionPlanTier;
    targetSectorLevel?: SectorPackageLevel;
    gatewayMode?: 'paymob_cloud_api' | 'paymob_hmac_verified';
  },
  secretKey: string = 'mantiqatix_paymob_hmac_secret_2026'
): PaymobPaymentIntention {
  const now = Date.now();
  const rand = Math.floor(100000 + Math.random() * 900000);
  const id = `pi_${now}_${rand}`;
  const merchantOrderId = `MX-ORD-${now}-${rand}`;
  const transactionRef = `PMB-EG-${rand}`;
  const amountEgp = Math.max(0, Number(input.amountEgp) || 0);
  const feeEgp = Math.max(0, Number(input.feeEgp) || 0);
  const totalPaidEgp = Number((amountEgp + feeEgp).toFixed(2));
  const amountCents = Math.round(totalPaidEgp * 100);
  const channel: PaymobGatewayChannel = input.channel || 'card';

  const hmacSignature = computePaymobHmacSignature(
    {
      merchantOrderId,
      amountCents,
      currency: 'EGP',
      success: true,
      transactionRef,
    },
    secretKey
  );

  return {
    id,
    merchantOrderId,
    transactionRef,
    purpose: input.purpose,
    businessId: input.businessId,
    businessName: input.businessName,
    walletId: input.walletId,
    subscriberId: input.subscriberId,
    customerName: input.customerName.trim() || 'عميل MantiqatiX',
    customerPhone: input.customerPhone.trim() || '01010171770',
    amountEgp,
    feeEgp,
    totalPaidEgp,
    channel,
    status: 'pending',
    hmacSignature,
    kioskBillReference: channel === 'kiosk' ? `984-${rand}` : undefined,
    targetTier: input.targetTier,
    targetSectorLevel: input.targetSectorLevel,
    gatewayMode: input.gatewayMode || 'paymob_hmac_verified',
    createdAt: new Date().toISOString(),
  };
}

export function addDaysToIsoDate(isoDateStr: string, daysToAdd: number): string {
  const base = isoDateStr ? new Date(`${isoDateStr}T00:00:00Z`) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(validBase.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
  return next.toISOString().split('T')[0];
}

export function diffDaysBetweenIsoDates(fromDateStr: string, toDateStr: string): number {
  const from = new Date(`${fromDateStr}T00:00:00Z`);
  const to = new Date(`${toDateStr}T00:00:00Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  return Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Atomically applies a verified Paymob Webhook confirmation to the database state.
 * Enforces 0% sales commission across all operations.
 */
export function applyConfirmedPaymobWebhookToState(
  state: {
    businesses: Business[];
    wallets: WalletAccount[];
    walletTransactions: WalletTransaction[];
    paymentIntents: PaymobPaymentIntention[];
  },
  intentionIdOrRef: string,
  paidDateStr: string = new Date().toISOString().split('T')[0]
): {
  success: boolean;
  error?: string;
  updatedIntention?: PaymobPaymentIntention;
  updatedBusiness?: Business;
  updatedWallet?: WalletAccount;
  newTransaction?: WalletTransaction;
  businesses: Business[];
  wallets: WalletAccount[];
  walletTransactions: WalletTransaction[];
  paymentIntents: PaymobPaymentIntention[];
} {
  const targetIntent = state.paymentIntents.find(
    (p) =>
      p.id === intentionIdOrRef ||
      p.transactionRef === intentionIdOrRef ||
      p.merchantOrderId === intentionIdOrRef
  );

  if (!targetIntent) {
    return {
      success: false,
      error: 'لم يتم العثور على طلب الدفع (Intention) في السجل.',
      ...state,
    };
  }

  const updatedIntention: PaymobPaymentIntention = {
    ...targetIntent,
    status: 'paid',
    paidAt: new Date().toISOString(),
  };

  const paymentIntents = state.paymentIntents.map((p) =>
    p.id === targetIntent.id ? updatedIntention : p
  );

  let businesses = [...state.businesses];
  let wallets = [...state.wallets];
  let walletTransactions = [...state.walletTransactions];
  let updatedBusiness: Business | undefined;
  let updatedWallet: WalletAccount | undefined;
  let newTransaction: WalletTransaction | undefined;

  const paymentMethodMap: Record<PaymobGatewayChannel, WalletTransaction['paymentMethod']> = {
    card: 'paymob_card',
    wallet: 'vodafone_cash',
    kiosk: 'paymob_card',
    instapay: 'instapay',
  };

  if (
    targetIntent.purpose === 'subscription_renewal' ||
    targetIntent.purpose === 'package_upgrade'
  ) {
    const biz = businesses.find((b) => b.id === targetIntent.businessId);
    if (biz) {
      const nextDueDate = addDaysToIsoDate(paidDateStr, 30);
      let modifiedBiz: Business = {
        ...biz,
        isVerified: true,
        verificationStatus: 'verified',
        paymentStatus: 'paid',
        overdueDaysCount: 0,
        isFrozen: false,
        paymentConfirmedByAdmin: true,
        lastPaymentDate: paidDateStr,
        paymentDueDate: nextDueDate,
        commissionType: 'subscription_only',
        commissionPercentage: 0,
        commissionFixed: 0,
        commissionFixedPerItem: 0,
        commissionPerOrder: 0,
      };

      if (targetIntent.targetSectorLevel) {
        modifiedBiz = {
          ...applySectorPackageUpgradeToBusiness(modifiedBiz, targetIntent.targetSectorLevel),
          paymentStatus: 'paid',
          overdueDaysCount: 0,
          isFrozen: false,
          paymentConfirmedByAdmin: true,
          lastPaymentDate: paidDateStr,
          paymentDueDate: nextDueDate,
        };
      } else if (targetIntent.targetTier) {
        modifiedBiz.subscriptionTier = targetIntent.targetTier;
        modifiedBiz.monthlySubscriptionFee = targetIntent.amountEgp;
      }

      updatedBusiness = modifiedBiz;
      businesses = businesses.map((b) => (b.id === biz.id ? modifiedBiz : b));
    }

    // Credit platform admin wallet with the monthly subscription fee
    const adminWallet = wallets.find((w) => w.id === ADMIN_MAIN_WALLET_ID) || wallets[0];
    if (adminWallet) {
      const newBalance = Number((adminWallet.availableBalance + targetIntent.amountEgp).toFixed(2));
      updatedWallet = {
        ...adminWallet,
        availableBalance: newBalance,
        updatedAt: paidDateStr,
      };
      wallets = wallets.map((w) => (w.id === adminWallet.id ? updatedWallet! : w));

      newTransaction = {
        id: `tx_pm_${Date.now()}`,
        walletId: adminWallet.id,
        ownerName: adminWallet.ownerName,
        type: 'deposit',
        amount: targetIntent.amountEgp,
        balanceAfter: newBalance,
        description: `تحصيل باقة اشتراك شهري عبر Paymob [${targetIntent.transactionRef}] — نشاط: ${
          targetIntent.businessName || updatedBusiness?.name || ''
        } (0% عمولات بيعية)`,
        paymentMethod: paymentMethodMap[targetIntent.channel],
        referenceId: targetIntent.transactionRef,
        status: 'completed',
        createdAt: new Date().toLocaleString('ar-EG'),
      };
      walletTransactions = [newTransaction, ...walletTransactions];
    }
  } else if (targetIntent.purpose === 'wallet_topup') {
    const targetWallet =
      wallets.find((w) => w.id === targetIntent.walletId) ||
      wallets.find((w) => w.ownerType === 'business' && w.ownerId === targetIntent.businessId) ||
      wallets[0];

    if (targetWallet) {
      const newBalance = Number((targetWallet.availableBalance + targetIntent.amountEgp).toFixed(2));
      updatedWallet = {
        ...targetWallet,
        availableBalance: newBalance,
        updatedAt: paidDateStr,
      };
      wallets = wallets.map((w) => (w.id === targetWallet.id ? updatedWallet! : w));

      newTransaction = {
        id: `tx_topup_${Date.now()}`,
        walletId: targetWallet.id,
        ownerName: targetWallet.ownerName,
        type: 'deposit',
        amount: targetIntent.amountEgp,
        balanceAfter: newBalance,
        description: `شحن رصيد المحفظة عبر بوابة Paymob [${targetIntent.transactionRef}]`,
        paymentMethod: paymentMethodMap[targetIntent.channel],
        referenceId: targetIntent.transactionRef,
        status: 'completed',
        createdAt: new Date().toLocaleString('ar-EG'),
      };
      walletTransactions = [newTransaction, ...walletTransactions];
    }
  } else if (targetIntent.purpose === 'order_checkout') {
    const bizWallet =
      wallets.find((w) => w.ownerType === 'business' && w.ownerId === targetIntent.businessId) ||
      wallets[0];

    if (bizWallet) {
      // 100% net order amount goes to merchant (0% sales commission)
      const newBalance = Number((bizWallet.availableBalance + targetIntent.amountEgp).toFixed(2));
      updatedWallet = {
        ...bizWallet,
        availableBalance: newBalance,
        updatedAt: paidDateStr,
      };
      wallets = wallets.map((w) => (w.id === bizWallet.id ? updatedWallet! : w));

      newTransaction = {
        id: `tx_ord_${Date.now()}`,
        walletId: bizWallet.id,
        ownerName: bizWallet.ownerName,
        type: 'deposit',
        amount: targetIntent.amountEgp,
        balanceAfter: newBalance,
        description: `تحصيل طلب عميل (${targetIntent.customerName}) عبر Paymob [${targetIntent.transactionRef}] — صافي 100% للنشاط (0% عمولة)`,
        paymentMethod: paymentMethodMap[targetIntent.channel],
        referenceId: targetIntent.transactionRef,
        status: 'completed',
        createdAt: new Date().toLocaleString('ar-EG'),
      };
      walletTransactions = [newTransaction, ...walletTransactions];
    }
  }

  return {
    success: true,
    updatedIntention,
    updatedBusiness,
    updatedWallet,
    newTransaction,
    businesses,
    wallets,
    walletTransactions,
    paymentIntents,
  };
}

/**
 * Evaluates a single business's monthly subscription billing cycle:
 * - Free tier (0 EGP): always 'free_tier'
 * - Paid tier:
 *   - 3 days or less before due date: 'due_soon_reminder'
 *   - 1 to 5 days past due date: 'grace_period_warning' (5-day grace period)
 *   - > 5 days past due date: 'frozen_overdue' (auto-frozen)
 */
export function evaluateBusinessBillingCycle(
  business: Business,
  referenceDateStr: string = new Date().toISOString().split('T')[0]
): BusinessBillingCycleReport {
  const tier: SubscriptionPlanTier = business.subscriptionTier || 'regular';
  const monthlyFeeEgp =
    tier === 'free'
      ? 0
      : business.monthlySubscriptionFee !== undefined
      ? business.monthlySubscriptionFee
      : tier === 'advanced'
      ? 1000
      : 500;

  const dueDate =
    business.paymentDueDate && business.paymentDueDate.length >= 10
      ? business.paymentDueDate
      : addDaysToIsoDate(referenceDateStr, 15);

  if (tier === 'free' || monthlyFeeEgp === 0) {
    return {
      businessId: business.id,
      businessName: business.name,
      governorate: business.governorate,
      category: business.category,
      subscriptionTier: 'free',
      monthlyFeeEgp: 0,
      paymentDueDate: dueDate,
      lastPaymentDate: business.lastPaymentDate,
      daysUntilDue: 365,
      overdueDays: 0,
      graceRemainingDays: 5,
      billingState: 'free_tier',
      statusLabelAr: 'باقة مجانية دائمة (0 ج.م)',
      isFrozen: false,
      nextRenewalDate: dueDate,
    };
  }

  // If explicit overdueDaysCount is higher than date diff, respect whichever reflects overdue state
  const dateDiff = diffDaysBetweenIsoDates(referenceDateStr, dueDate); // positive if dueDate is in the future
  const computedOverdue = dateDiff < 0 ? Math.abs(dateDiff) : 0;
  const effectiveOverdue = Math.max(computedOverdue, business.overdueDaysCount || 0);
  const daysUntilDue = effectiveOverdue > 0 ? -effectiveOverdue : dateDiff;
  const graceRemainingDays = Math.max(0, 5 - effectiveOverdue);

  if (effectiveOverdue > 5 || business.isFrozen) {
    return {
      businessId: business.id,
      businessName: business.name,
      governorate: business.governorate,
      category: business.category,
      subscriptionTier: tier,
      monthlyFeeEgp,
      paymentDueDate: dueDate,
      lastPaymentDate: business.lastPaymentDate,
      daysUntilDue,
      overdueDays: Math.max(effectiveOverdue, 6),
      graceRemainingDays: 0,
      billingState: 'frozen_overdue',
      statusLabelAr: `مجمد تلقائياً لتجاوز مهلة الـ 5 أيام (${Math.max(effectiveOverdue, 6)} يوم تأخير)`,
      reminderMessageAr: `تنبيه عاجل: تم تجميد نشاط "${business.name}" مؤقتاً لتجاوز فترة السماح (5 أيام) في سداد الاشتراك الشهري (${monthlyFeeEgp} ج.م). سدد الآن عبر Paymob أو المحفظة لإعادة التفعيل الفوري.`,
      isFrozen: true,
      nextRenewalDate: addDaysToIsoDate(referenceDateStr, 30),
    };
  }

  if (effectiveOverdue >= 1 && effectiveOverdue <= 5) {
    return {
      businessId: business.id,
      businessName: business.name,
      governorate: business.governorate,
      category: business.category,
      subscriptionTier: tier,
      monthlyFeeEgp,
      paymentDueDate: dueDate,
      lastPaymentDate: business.lastPaymentDate,
      daysUntilDue,
      overdueDays: effectiveOverdue,
      graceRemainingDays,
      billingState: 'grace_period_warning',
      statusLabelAr: `فترة سماح (${effectiveOverdue} من 5 أيام) — متبقي ${graceRemainingDays} أيام قبل التجميد`,
      reminderMessageAr: `تذكير هام: حان موعد سداد الباقة الشهرية (${monthlyFeeEgp} ج.م) لنشاط "${business.name}". متبقي ${graceRemainingDays} أيام في فترة السماح قبل التجميد التلقائي.`,
      isFrozen: false,
      nextRenewalDate: addDaysToIsoDate(dueDate, 30),
    };
  }

  if (daysUntilDue >= 0 && daysUntilDue <= 3) {
    return {
      businessId: business.id,
      businessName: business.name,
      governorate: business.governorate,
      category: business.category,
      subscriptionTier: tier,
      monthlyFeeEgp,
      paymentDueDate: dueDate,
      lastPaymentDate: business.lastPaymentDate,
      daysUntilDue,
      overdueDays: 0,
      graceRemainingDays: 5,
      billingState: 'due_soon_reminder',
      statusLabelAr:
        daysUntilDue === 0
          ? 'يستحق التجديد اليوم'
          : `يستحق التجديد خلال ${daysUntilDue} أيام`,
      reminderMessageAr: `إشعار تجديد الباقة الشهرية: يستحق اشتراك نشاط "${business.name}" (${monthlyFeeEgp} ج.م) بتاريخ ${dueDate}.`,
      isFrozen: false,
      nextRenewalDate: addDaysToIsoDate(dueDate, 30),
    };
  }

  return {
    businessId: business.id,
    businessName: business.name,
    governorate: business.governorate,
    category: business.category,
    subscriptionTier: tier,
    monthlyFeeEgp,
    paymentDueDate: dueDate,
    lastPaymentDate: business.lastPaymentDate,
    daysUntilDue,
    overdueDays: 0,
    graceRemainingDays: 5,
    billingState: 'active_paid',
    statusLabelAr: `مسدد ونشط (التجديد القادم: ${dueDate})`,
    isFrozen: false,
    nextRenewalDate: dueDate,
  };
}

/**
 * Runs a full automated billing sweep across all businesses:
 * - Evaluates every business's billing state
 * - Optionally auto-renews due/overdue businesses from their business wallet if their id is in `autoRenewEnabledBusinessIds`
 * - Updates `paymentStatus`, `overdueDaysCount`, and `isFrozen`
 * - Generates reminder notifications for due_soon, grace_period, and frozen businesses
 */
export function runAutomatedBillingSweep(params: {
  businesses: Business[];
  wallets: WalletAccount[];
  referenceDateStr?: string;
  autoRenewEnabledBusinessIds?: string[];
}): AutomatedBillingSweepResult {
  const referenceDate = params.referenceDateStr || new Date().toISOString().split('T')[0];
  const autoRenewSet = new Set(params.autoRenewEnabledBusinessIds || []);

  const updatedWallets = [...params.wallets];
  const newTransactions: WalletTransaction[] = [];
  const notificationsGenerated: AutomatedBillingSweepResult['notificationsGenerated'] = [];
  const reports: BusinessBillingCycleReport[] = [];

  let freeTierCount = 0;
  let activePaidCount = 0;
  let dueSoonRemindersCount = 0;
  let gracePeriodCount = 0;
  let newlyFrozenCount = 0;
  let autoRenewedFromWalletCount = 0;

  const updatedBusinesses = params.businesses.map((biz) => {
    let currentBiz: Business = {
      ...biz,
      commissionType: 'subscription_only',
      commissionPercentage: 0,
      commissionFixed: 0,
      commissionFixedPerItem: 0,
      commissionPerOrder: 0,
    };

    let report = evaluateBusinessBillingCycle(currentBiz, referenceDate);

    // Check if auto-renewal from business wallet is enabled and due/overdue
    if (
      autoRenewSet.has(currentBiz.id) &&
      report.monthlyFeeEgp > 0 &&
      (report.billingState === 'due_soon_reminder' ||
        report.billingState === 'grace_period_warning' ||
        report.billingState === 'frozen_overdue')
    ) {
      const walletIdx = updatedWallets.findIndex(
        (w) => w.ownerType === 'business' && w.ownerId === currentBiz.id
      );
      if (walletIdx >= 0 && updatedWallets[walletIdx].availableBalance >= report.monthlyFeeEgp) {
        const w = updatedWallets[walletIdx];
        const nextBalance = Number((w.availableBalance - report.monthlyFeeEgp).toFixed(2));
        updatedWallets[walletIdx] = {
          ...w,
          availableBalance: nextBalance,
          updatedAt: referenceDate,
        };

        const nextDue = addDaysToIsoDate(referenceDate, 30);
        currentBiz = {
          ...currentBiz,
          paymentStatus: 'paid',
          overdueDaysCount: 0,
          isFrozen: false,
          paymentConfirmedByAdmin: true,
          lastPaymentDate: referenceDate,
          paymentDueDate: nextDue,
        };

        newTransactions.push({
          id: `tx_autorenew_${Date.now()}_${currentBiz.id}`,
          walletId: w.id,
          ownerName: w.ownerName,
          type: 'withdrawal',
          amount: report.monthlyFeeEgp,
          balanceAfter: nextBalance,
          description: `تجديد آلي للاشتراك الشهري (${report.monthlyFeeEgp} ج.م) من محفظة النشاط — صالح حتى ${nextDue} (0% عمولات بيعية)`,
          paymentMethod: 'internal_ledger',
          status: 'completed',
          createdAt: new Date().toLocaleString('ar-EG'),
        });

        notificationsGenerated.push({
          id: `notif_autorenew_${Date.now()}_${currentBiz.id}`,
          title: `تم التجديد الآلي لباقة ${currentBiz.name}`,
          body: `تم خصم ${report.monthlyFeeEgp} ج.م من محفظة النشاط وتجديد الاشتراك الشهري تلقائياً حتى ${nextDue}.`,
          timestamp: new Date().toISOString(),
          target: currentBiz.id,
        });

        autoRenewedFromWalletCount++;
        report = evaluateBusinessBillingCycle(currentBiz, referenceDate);
      }
    }

    if (report.billingState === 'free_tier') {
      freeTierCount++;
    } else if (report.billingState === 'active_paid') {
      activePaidCount++;
      currentBiz = {
        ...currentBiz,
        paymentStatus: 'paid',
        overdueDaysCount: 0,
        isFrozen: false,
      };
    } else if (report.billingState === 'due_soon_reminder') {
      dueSoonRemindersCount++;
      if (report.reminderMessageAr) {
        notificationsGenerated.push({
          id: `notif_due_${Date.now()}_${currentBiz.id}`,
          title: `تذكير تجديد الباقة الشهرية — ${currentBiz.name}`,
          body: report.reminderMessageAr,
          timestamp: new Date().toISOString(),
          target: currentBiz.id,
        });
      }
    } else if (report.billingState === 'grace_period_warning') {
      gracePeriodCount++;
      currentBiz = {
        ...currentBiz,
        paymentStatus: 'overdue',
        overdueDaysCount: report.overdueDays,
        isFrozen: false,
      };
      if (report.reminderMessageAr) {
        notificationsGenerated.push({
          id: `notif_grace_${Date.now()}_${currentBiz.id}`,
          title: `مهلة سماح السداد (${report.graceRemainingDays} أيام متبقية) — ${currentBiz.name}`,
          body: report.reminderMessageAr,
          timestamp: new Date().toISOString(),
          target: currentBiz.id,
        });
      }
    } else if (report.billingState === 'frozen_overdue') {
      if (!biz.isFrozen) newlyFrozenCount++;
      currentBiz = {
        ...currentBiz,
        paymentStatus: 'frozen',
        overdueDaysCount: report.overdueDays,
        isFrozen: true,
        paymentConfirmedByAdmin: false,
      };
      if (report.reminderMessageAr) {
        notificationsGenerated.push({
          id: `notif_freeze_${Date.now()}_${currentBiz.id}`,
          title: `تجميد تلقائي لتأخر سداد الباقة — ${currentBiz.name}`,
          body: report.reminderMessageAr,
          timestamp: new Date().toISOString(),
          target: currentBiz.id,
        });
      }
    }

    reports.push(report);
    return currentBiz;
  });

  return {
    executedAt: new Date().toLocaleString('ar-EG'),
    referenceDate,
    totalScanned: params.businesses.length,
    freeTierCount,
    activePaidCount,
    dueSoonRemindersCount,
    gracePeriodCount,
    newlyFrozenCount,
    autoRenewedFromWalletCount,
    reports,
    updatedBusinesses,
    updatedWallets,
    newTransactions,
    notificationsGenerated,
  };
}
