import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import {
  evaluateBusinessBillingCycle,
  BusinessBillingCycleReport,
  PaymobGatewayChannel,
  PaymobPaymentIntention,
} from '../../utils/billingEngine';
import {
  CreditCard,
  ShieldCheck,
  RefreshCw,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Smartphone,
  QrCode,
  Wallet,
  Lock,
  Clock,
} from 'lucide-react';

interface AutomatedBillingPaymobPanelProps {
  mode: 'merchant' | 'admin';
}

export const AutomatedBillingPaymobPanel: React.FC<AutomatedBillingPaymobPanelProps> = ({
  mode,
}) => {
  const {
    currentBusiness,
    businesses,
    updateBusiness,
    performWalletTransaction,
  } = useApp();

  const [isLoading, setIsLoading] = useState(false);
  const [isRunningSweep, setIsRunningSweep] = useState(false);
  const [isPayingSub, setIsPayingSub] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<PaymobGatewayChannel>('card');
  const [autoRenewIds, setAutoRenewIds] = useState<string[]>([]);
  const [paymentIntents, setPaymentIntents] = useState<PaymobPaymentIntention[]>([]);
  const [recentSweepLogs, setRecentSweepLogs] = useState<any[]>([]);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    title: string;
    detail?: string;
    hmacRef?: string;
  } | null>(null);

  const fetchBillingStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/billing/status');
      const data = await res.json();
      if (data?.success) {
        if (Array.isArray(data.summary?.autoRenewEnabledIds)) {
          setAutoRenewIds(data.summary.autoRenewEnabledIds);
        }
        if (Array.isArray(data.paymentIntents)) {
          setPaymentIntents(data.paymentIntents);
        }
        if (Array.isArray(data.summary?.recentSweepLogs)) {
          setRecentSweepLogs(data.summary.recentSweepLogs);
        }
      }
    } catch {
      // ignore network error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBillingStatus();
  }, [fetchBillingStatus]);

  const todayIso = new Date().toISOString().split('T')[0];

  const allReports: BusinessBillingCycleReport[] = React.useMemo(
    () => businesses.map((b) => evaluateBusinessBillingCycle(b, todayIso)),
    [businesses, todayIso]
  );

  const currentBizReport: BusinessBillingCycleReport | null = React.useMemo(
    () => (currentBusiness ? evaluateBusinessBillingCycle(currentBusiness, todayIso) : null),
    [currentBusiness, todayIso]
  );

  const handleToggleAutoRenew = async (businessId: string) => {
    const isCurrentlyEnabled = autoRenewIds.includes(businessId);
    const nextState = !isCurrentlyEnabled;
    setAutoRenewIds((prev) =>
      nextState ? [...prev, businessId] : prev.filter((id) => id !== businessId)
    );
    try {
      await fetch('/api/billing/toggle-autorenew', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, enabled: nextState }),
      });
      setFeedbackBanner({
        type: 'success',
        title: nextState
          ? 'تم تفعيل التجديد الشهري التلقائي من محفظة النشاط بنجاح!'
          : 'تم إيقاف التجديد التلقائي من المحفظة.',
      });
    } catch {
      // ignore
    }
  };

  const handlePaySubscriptionViaPaymob = async (targetBizId?: string) => {
    const biz =
      businesses.find((b) => b.id === (targetBizId || currentBusiness?.id)) || currentBusiness;
    if (!biz) return;

    setIsPayingSub(true);
    setFeedbackBanner(null);

    try {
      const amount = biz.monthlySubscriptionFee || 500;
      const res = await fetch('/api/billing/pay-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: biz.id,
          channel: selectedChannel,
          amountEgp: amount,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'تعذر إتمام سداد الاشتراك عبر بوابة Paymob.');
      }

      if (data.updatedBusiness) {
        updateBusiness(data.updatedBusiness);
      }

      performWalletTransaction({
        type: 'deposit',
        amount,
        description: `تحصيل اشتراك باقة شهرية عبر Paymob [${data.intention?.transactionRef}] — نشاط: ${biz.name} (0% عمولات بيعية)`,
        paymentMethod: selectedChannel === 'wallet' ? 'vodafone_cash' : selectedChannel === 'instapay' ? 'instapay' : 'paymob_card',
        referenceId: data.intention?.transactionRef,
      });

      await fetchBillingStatus();

      setFeedbackBanner({
        type: 'success',
        title: `تم سداد وتجديد الباقة الشهرية لنشاط "${biz.name}" لمدة +30 يوماً عبر Paymob!`,
        detail: `تاريخ الاستحقاق الجديد: ${data.updatedBusiness?.paymentDueDate} • العمولة البيعية: 0% • التوقيع الأمني: ${data.intention?.hmacSignature?.slice(0, 24)}...`,
        hmacRef: data.intention?.transactionRef,
      });
    } catch (err: any) {
      setFeedbackBanner({
        type: 'error',
        title: err?.message || 'حدث خطأ أثناء الاتصال ببوابة Paymob.',
      });
    } finally {
      setIsPayingSub(false);
    }
  };

  const handleRunAutomatedBillingSweep = async () => {
    setIsRunningSweep(true);
    setFeedbackBanner(null);

    try {
      const res = await fetch('/api/billing/run-sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceDate: todayIso }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'تعذر تشغيل الفحص الآلي لدورة الفوترة.');
      }

      await fetchBillingStatus();
      const log = data.sweepLog;
      setFeedbackBanner({
        type: 'success',
        title: `اكتمل الفحص الآلي لدورة الفوترة الشهرية لـ ${log.totalScanned} نشاطاً بنجاح!`,
        detail: `نشط ومسدد: ${log.activePaidCount} • تذكير تجديد (خلال 3 أيام): ${log.dueSoonRemindersCount} • فترة سماح (5 أيام): ${log.gracePeriodCount} • تجديد تلقائي من المحفظة: ${log.autoRenewedFromWalletCount}`,
      });
    } catch (err: any) {
      setFeedbackBanner({
        type: 'error',
        title: err?.message || 'فشل تشغيل الفحص الآلي لدورة الفوترة.',
      });
    } finally {
      setIsRunningSweep(false);
    }
  };

  return (
    <div
      className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5"
      dir="rtl"
      data-testid="phase2-billing-paymob-panel"
    >
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="bg-blue-600 text-white text-[11px] font-black px-3 py-0.5 rounded-full flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5" />
              <span>PAYMOB LIVE & WEBHOOK HMAC</span>
            </span>
            <span className="bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-black px-3 py-0.5 rounded-full flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>دورة الفوترة الشهرية الآلية • بدون عمولات بيعية (0%)</span>
            </span>
          </div>
          <h3 className="font-black text-base sm:text-lg text-slate-900">
            {mode === 'admin'
              ? 'مركز الفوترة الشهرية الآلية وبوابة Paymob الموثقة (Webhook HMAC)'
              : `دورة تجديد الباقة الشهرية وبوابة الدفع الفوري Paymob — ${currentBusiness?.name || ''}`}
          </h3>
          <p className="text-xs text-slate-500">
            تذكير آلي قبل الاستحقاق بـ 3 أيام • مهلة سماح 5 أيام • تجديد فوري عبر البطاقات البنكية أو فودافون كاش أو إنستا باي أو محفظة النشاط.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {mode === 'admin' && (
            <button
              type="button"
              disabled={isRunningSweep}
              onClick={handleRunAutomatedBillingSweep}
              data-testid="run-billing-sweep-btn"
              className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs px-4 py-2.5 rounded-2xl flex items-center gap-2 shadow-sm cursor-pointer transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningSweep ? 'animate-spin' : ''}`} />
              <span>تشغيل الفحص اليومي الآلي للباقات</span>
            </button>
          )}
          <button
            type="button"
            disabled={isLoading}
            onClick={fetchBillingStatus}
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-3 py-2.5 rounded-2xl flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>تحديث السجل</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-start justify-between gap-3 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="space-y-1">
            <div className="font-black flex items-center gap-1.5 text-sm">
              {feedbackBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedbackBanner.title}</span>
            </div>
            {feedbackBanner.detail && (
              <p className="text-[11px] font-semibold opacity-90">{feedbackBanner.detail}</p>
            )}
            {feedbackBanner.hmacRef && (
              <div className="inline-flex items-center gap-2 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-[11px] font-mono font-black text-blue-800 mt-1">
                <span>Paymob Ref: {feedbackBanner.hmacRef}</span>
                <span className="text-emerald-700">✓ HMAC Verified</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-slate-400 hover:text-slate-700 font-black px-1.5 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Current Business Billing Card & Instant Paymob Renewal */}
      {currentBizReport && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left 7 cols: Current Business Cycle Status */}
          <div className="lg:col-span-7 bg-slate-50 rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <span className="text-[11px] font-bold text-slate-500">حالة دورة الفوترة الشهرية للنشاط المحدد:</span>
                <h4 className="font-black text-base text-slate-900 mt-0.5">
                  {currentBizReport.businessName}
                </h4>
              </div>
              <span
                className={`text-[11px] font-black px-3 py-1 rounded-full ${
                  currentBizReport.billingState === 'frozen_overdue'
                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                    : currentBizReport.billingState === 'grace_period_warning'
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}
              >
                {currentBizReport.statusLabelAr}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                <div className="text-[10px] font-bold text-slate-500">قيمة الباقة الشهرية</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {currentBizReport.monthlyFeeEgp} ج.م
                </div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                <div className="text-[10px] font-bold text-slate-500">العمولة البيعية</div>
                <div className="text-sm font-black text-emerald-700 mt-0.5">0% (مجاناً)</div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                <div className="text-[10px] font-bold text-slate-500">موعد التجديد القادم</div>
                <div className="text-xs font-black text-indigo-900 mt-1">
                  {currentBizReport.paymentDueDate}
                </div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                <div className="text-[10px] font-bold text-slate-500">مهلة السماح المتبقية</div>
                <div className="text-sm font-black text-amber-700 mt-0.5">
                  {currentBizReport.graceRemainingDays} من 5 أيام
                </div>
              </div>
            </div>

            {/* Auto-renew from Wallet toggle */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-indigo-600 shrink-0" />
                <div>
                  <div className="text-xs font-black text-slate-800">
                    التجديد التلقائي للباقة من رصيد محفظة النشاط
                  </div>
                  <div className="text-[10px] text-slate-500">
                    خصم قيمة الاشتراك الشهري آلياً عند حلول تاريخ الاستحقاق لمنع التجميد
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleToggleAutoRenew(currentBizReport.businessId)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  autoRenewIds.includes(currentBizReport.businessId)
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                {autoRenewIds.includes(currentBizReport.businessId) ? 'مفعّل تلقائياً ✓' : 'تفعيل التجديد الآلي'}
              </button>
            </div>
          </div>

          {/* Right 5 cols: Instant Paymob Subscription Payment Box */}
          <div className="lg:col-span-5 bg-gradient-to-br from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4 border border-blue-500/30">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-amber-300 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  <span>بوابة سداد الباقات الفورية (Paymob Egypt)</span>
                </span>
                <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded text-blue-200 font-mono">
                  HMAC-SHA512
                </span>
              </div>
              <div className="text-xs text-slate-300">
                اختر وسيلة السداد لتجديد باقة النشاط لمدة <strong>+30 يوماً</strong> فوراً:
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedChannel('card')}
                className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  selectedChannel === 'card'
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>بطاقة بنكية / ميزة</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedChannel('wallet')}
                className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  selectedChannel === 'wallet'
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>فودافون / محافظ كاش</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedChannel('instapay')}
                className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  selectedChannel === 'instapay'
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>إنستا باي (InstaPay)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedChannel('kiosk')}
                className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  selectedChannel === 'kiosk'
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>منافذ أمان / فوري</span>
              </button>
            </div>

            <button
              type="button"
              disabled={isPayingSub}
              onClick={() => handlePaySubscriptionViaPaymob(currentBizReport.businessId)}
              data-testid="paymob-renew-sub-btn"
              className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black text-xs py-3 px-4 rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {isPayingSub
                  ? 'جاري تأكيد الدفع والتحقق من توقيع Paymob HMAC...'
                  : `سداد وتجديد الباقة الآن (${currentBizReport.monthlyFeeEgp || 500} ج.م • +30 يوم)`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Admin Overview of All Businesses Billing Cycle + Recent Paymob Webhook Intents */}
      {mode === 'admin' && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-lg font-black text-emerald-800">
                {allReports.filter((r) => r.billingState === 'active_paid').length}
              </div>
              <div className="text-[11px] font-bold text-emerald-700">أنشطة مسددة ونشطة</div>
            </div>
            <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
              <div className="text-lg font-black text-indigo-800">
                {allReports.filter((r) => r.billingState === 'due_soon_reminder').length}
              </div>
              <div className="text-[11px] font-bold text-indigo-700">تذكير تجديد (خلال 3 أيام)</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-lg font-black text-amber-800">
                {allReports.filter((r) => r.billingState === 'grace_period_warning').length}
              </div>
              <div className="text-[11px] font-bold text-amber-700">فترة سماح (1-5 أيام)</div>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
              <div className="text-lg font-black text-rose-800">
                {allReports.filter((r) => r.billingState === 'frozen_overdue').length}
              </div>
              <div className="text-[11px] font-bold text-rose-700">مجمد لتجاوز المهلة</div>
            </div>
            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
              <div className="text-lg font-black text-blue-800">{paymentIntents.length}</div>
              <div className="text-[11px] font-bold text-blue-700">معاملات Paymob HMAC</div>
            </div>
          </div>

          {/* Recent Paymob Webhook Transactions Table */}
          {paymentIntents.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-black text-xs text-slate-800 flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-blue-600" />
                  <span>سجل إشعارات الدفع الفوري (Paymob Intentions & HMAC Webhooks):</span>
                </h4>
                {recentSweepLogs.length > 0 && (
                  <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>آخر فحص آلي للفوترة: {recentSweepLogs[0].executedAt}</span>
                  </span>
                )}
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-black border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">مرجع Paymob</th>
                      <th className="py-2.5 px-3">النشاط / العميل</th>
                      <th className="py-2.5 px-3">الغرض</th>
                      <th className="py-2.5 px-3">الوسيلة</th>
                      <th className="py-2.5 px-3">المبلغ المسدد</th>
                      <th className="py-2.5 px-3">توقيع HMAC</th>
                      <th className="py-2.5 px-3">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paymentIntents.slice(0, 6).map((pi) => (
                      <tr key={pi.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-mono font-black text-blue-800">
                          {pi.transactionRef}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {pi.businessName || pi.customerName}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-600">
                          {pi.purpose === 'subscription_renewal'
                            ? 'تجديد باقة شهرية'
                            : pi.purpose === 'package_upgrade'
                            ? 'ترقية مستوى باقة'
                            : pi.purpose === 'wallet_topup'
                            ? 'شحن محفظة إلكترونية'
                            : 'سداد طلب عميل (0% عمولة)'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-700">{pi.channel}</td>
                        <td className="py-2.5 px-3 font-black text-emerald-700">
                          {pi.totalPaidEgp.toLocaleString('ar-EG')} ج.م
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-slate-500">
                          {pi.hmacSignature.slice(0, 18)}...
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded-full text-[10px]">
                            ✓ مؤكد HMAC
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
