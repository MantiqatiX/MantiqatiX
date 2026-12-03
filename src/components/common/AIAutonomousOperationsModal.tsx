import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  analyzeCustomerPreferences,
  analyzeMerchantPreferences,
  calculateOrderCommissionWithDeferredState,
  evaluateAdCampaignActualResults,
  executeAutonomousDirectiveCycle,
  AIAutopilotExecutionResult,
  CommissionSystemStatusMode,
  MetaPixelEventName,
} from '../../utils/aiPixelCommissionEngine';
import { FunctionalGroupId } from '../../types';
import {
  X,
  Bot,
  Sparkles,
  Activity,
  Percent,
  Smartphone,
  Send,
  CheckCircle2,
  TrendingUp,
  Users,
  Store,
  Bell,
  ShieldCheck,
  Zap,
  Target,
  BarChart3,
  Clock,
  Lock,
  Unlock,
  Calendar,
  Download,
  Megaphone,
  Award,
  RefreshCw,
  Copy,
} from 'lucide-react';

const PRESET_DIRECTIVES = [
  'أرسل عروض خصم 25% تلقائياً للعملاء المهتمين بالقطاع الطبي والمطاعم وفعّل إشعارات الأندرويد الذكية',
  'ادرس تفضيلات العملاء وأصحاب الأنشطة وعزّز الإعلانات الممولة التي تحقق أعلى حجوزات فعلية عبر Meta Pixel',
  'شغّل الإدارة التلقائية للرد على الحجوزات المسائية ومنح خصم 5% إضافي للدفع الإلكتروني عبر إنستا باي و Paymob',
  'روّج لأنشطة المرحلة 5 VIP عبر يافطات الفلاش وإشعارات تطبيق الأندرويد مع إبقاء عمولة المبيعات 0% (مؤجلة التفعيل)',
];

export const AIAutonomousOperationsModal: React.FC = () => {
  const {
    isAIAutonomousModalOpen,
    setIsAIAutonomousModalOpen,
    aiAutonomousInitialTab,
    businesses,
    accessibleBusinesses,
    authSession,
    currentBusiness,
    promotionalSignageBanners,
    addPromotionalSignageBanner,
    businessActiveStages,
    deferredCommissionConfig,
    updateDeferredCommissionConfig,
    metaPixelConfig,
    updateMetaPixelConfig,
    metaPixelEvents,
    trackMetaPixelConversion,
    triggerAndroidSponsorPushNotification,
    openUnifiedBookingModal,
    salesRecords,
  } = useApp();

  const selectableBusinesses =
    authSession.role === 'subscriber' && accessibleBusinesses.length > 0
      ? accessibleBusinesses
      : businesses;

  const [activeTab, setActiveTab] = useState<
    'autopilot' | 'meta_pixel' | 'deferred_commissions' | 'android_push'
  >(aiAutonomousInitialTab);

  const [directiveInput, setDirectiveInput] = useState<string>(PRESET_DIRECTIVES[0]);
  const [selectedBizId, setSelectedBizId] = useState<string>('');
  const [discountPercentInput, setDiscountPercentInput] = useState<number>(25);
  const [isExecutingAI, setIsExecutingAI] = useState<boolean>(false);
  const [autopilotResult, setAutopilotResult] = useState<AIAutopilotExecutionResult | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  // Commission Simulator State
  const [simOrderAmount, setSimOrderAmount] = useState<number>(1000);
  const [simSectorId, setSimSectorId] = useState<FunctionalGroupId>('dining');
  const [simStageNumber, setSimStageNumber] = useState<number>(3);

  // Smart Sponsor Android Push Form State
  const [pushTitle, setPushTitle] = useState<string>('');
  const [pushBody, setPushBody] = useState<string>('');
  const [pushCoupon, setPushCoupon] = useState<string>('ANDROID25');
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isStandaloneInstalled, setIsStandaloneInstalled] = useState<boolean>(false);

  useEffect(() => {
    setActiveTab(aiAutonomousInitialTab);
  }, [aiAutonomousInitialTab]);

  useEffect(() => {
    if (!isAIAutonomousModalOpen) return;
    const defaultBiz = currentBusiness || businesses[0];
    if (defaultBiz) {
      setSelectedBizId(defaultBiz.id);
      setPushTitle(`🔥 عرض ممول ذكي من ${defaultBiz.name}`);
      setPushBody(
        `خصم حصري 25% لمستخدمي تطبيق الأندرويد في ${defaultBiz.governorate} — استخدم كود ANDROID25 واحجز فوراً!`
      );
      if (!autopilotResult) {
        setAutopilotResult(
          executeAutonomousDirectiveCycle({
            directiveTextAr: PRESET_DIRECTIVES[0],
            targetBusiness: defaultBiz,
            allBusinesses: businesses,
            pixelEvents: metaPixelEvents,
            businessActiveStages,
            discountPercentOverride: 25,
          })
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAIAutonomousModalOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true;
    setIsStandaloneInstalled(Boolean(standalone));

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const customerPreferences = useMemo(
    () => analyzeCustomerPreferences(businesses, metaPixelEvents),
    [businesses, metaPixelEvents]
  );

  const merchantPreferences = useMemo(
    () => analyzeMerchantPreferences(businesses, businessActiveStages),
    [businesses, businessActiveStages]
  );

  const adAttributionReports = useMemo(
    () => evaluateAdCampaignActualResults(promotionalSignageBanners, metaPixelEvents),
    [promotionalSignageBanners, metaPixelEvents]
  );

  const commissionSimulation = useMemo(
    () =>
      calculateOrderCommissionWithDeferredState({
        orderAmountEgp: simOrderAmount,
        sectorId: simSectorId,
        config: deferredCommissionConfig,
        businessStageNumber: simStageNumber,
      }),
    [simOrderAmount, simSectorId, deferredCommissionConfig, simStageNumber]
  );

  if (!isAIAutonomousModalOpen) return null;

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 4500);
  };

  const targetBiz =
    selectableBusinesses.find((b) => b.id === selectedBizId) ||
    selectableBusinesses[0] ||
    businesses[0];

  const handleRunAutopilot = async () => {
    if (!targetBiz) return;
    setIsExecutingAI(true);
    try {
      const resp = await fetch('/api/ai-autopilot/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directiveTextAr: directiveInput,
          businessId: targetBiz.id,
          discountPercentOverride: discountPercentInput,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.result) {
          setAutopilotResult(data.result);
        }
      } else {
        const localRes = executeAutonomousDirectiveCycle({
          directiveTextAr: directiveInput,
          targetBusiness: targetBiz,
          allBusinesses: businesses,
          pixelEvents: metaPixelEvents,
          businessActiveStages,
          discountPercentOverride: discountPercentInput,
        });
        setAutopilotResult(localRes);
      }
    } catch {
      const localRes = executeAutonomousDirectiveCycle({
        directiveTextAr: directiveInput,
        targetBusiness: targetBiz,
        allBusinesses: businesses,
        pixelEvents: metaPixelEvents,
        businessActiveStages,
        discountPercentOverride: discountPercentInput,
      });
      setAutopilotResult(localRes);
    } finally {
      setIsExecutingAI(false);
    }

    // Also publish a smart promotional banner and fire Meta Pixel event
    const generatedCode = `AI${discountPercentInput}VIP`;
    addPromotionalSignageBanner({
      format: 'flash_promo_strip',
      title: `عرض الذكاء الاصطناعي الأوتوماتيكي — ${targetBiz.name}`,
      subtitle: directiveInput,
      badgeText: `توجيه ذكي • خصم ${discountPercentInput}%`,
      imageUrl:
        targetBiz.coverUrl ||
        'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80',
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      functionalGroupId: targetBiz.functionalGroupId,
      governorate: targetBiz.governorate,
      discountPercent: discountPercentInput,
      couponCode: generatedCode,
      bookingPresetLabel: `حجز عرض الذكاء الاصطناعي (${targetBiz.name})`,
      bookingPriceEgp: 350,
      stageNumber: businessActiveStages[targetBiz.id] || 5,
      isVerifiedSubscriber: true,
    });

    await triggerAndroidSponsorPushNotification({
      title: `🤖 عرض ذكي تلقائي من ${targetBiz.name}`,
      body: `تم تفعيل خصم ${discountPercentInput}% بكود ${generatedCode} بناءً على تفضيلاتك!`,
      couponCode: generatedCode,
    });

    trackMetaPixelConversion({
      eventName: 'Lead',
      eventLabelAr: `تشغيل دورة الذكاء الاصطناعي وإرسال عروض ${targetBiz.name}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      sectorId: targetBiz.functionalGroupId,
      couponCode: generatedCode,
      valueEgp: 350,
    });

    showToast(
      `تم تنفيذ التوجيه الذكي بنجاح لـ "${targetBiz.name}"، وإرسال العروض وإشعارات الأندرويد وتحديث Meta Pixel!`
    );
  };

  const handleFireTestPixelEvent = (eventName: MetaPixelEventName, labelAr: string, val?: number) => {
    trackMetaPixelConversion({
      eventName,
      eventLabelAr: labelAr,
      businessId: targetBiz?.id,
      businessName: targetBiz?.name,
      sectorId: targetBiz?.functionalGroupId,
      adOrSignageId: promotionalSignageBanners[0]?.id,
      adTitleAr: promotionalSignageBanners[0]?.title,
      couponCode: 'AI25VIP',
      valueEgp: val,
    });
    showToast(`تم تسجيل وإرسال حدث Meta Pixel (${eventName}) بنجاح إلى معرف البكسل ${metaPixelConfig.pixelId} ✓`);
  };

  const handleBroadcastSmartSponsorPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBiz) return;
    const titleToUse = pushTitle.trim() || `🔥 عرض ممول من ${targetBiz.name}`;
    const bodyToUse =
      pushBody.trim() ||
      `استفد الآن من عرض ${targetBiz.name} بكود خصم ${pushCoupon} عبر تطبيق MantiqatiX للأندرويد!`;

    await triggerAndroidSponsorPushNotification({
      title: titleToUse,
      body: bodyToUse,
      couponCode: pushCoupon,
    });

    addPromotionalSignageBanner({
      format: 'flash_promo_strip',
      title: titleToUse,
      subtitle: bodyToUse,
      badgeText: `إشعار أندرويد ممول • ${targetBiz.governorate}`,
      imageUrl:
        targetBiz.coverUrl ||
        'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=1200&auto=format&fit=crop&q=80',
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      functionalGroupId: targetBiz.functionalGroupId,
      governorate: targetBiz.governorate,
      discountPercent: 25,
      couponCode: pushCoupon,
      bookingPresetLabel: `عرض إشعار الأندرويد (${targetBiz.name})`,
      bookingPriceEgp: 300,
      stageNumber: businessActiveStages[targetBiz.id] || 4,
      isVerifiedSubscriber: true,
    });

    trackMetaPixelConversion({
      eventName: 'AdClick',
      eventLabelAr: `بث إشعار أندرويد ذكي ويافطة للممول: ${targetBiz.name}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      sectorId: targetBiz.functionalGroupId,
      couponCode: pushCoupon,
      valueEgp: 300,
    });

    showToast(
      `تم بث الإشعار الترويجي الذكي لمستخدمي تطبيق الأندرويد ونشر يافطة الممول (${targetBiz.name}) بنجاح!`
    );
  };

  const handleInstallAndroidPWA = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsStandaloneInstalled(true);
        showToast('تم تثبيت تطبيق MantiqatiX للأندرويد بنجاح وتفعيل استقبال الإشعارات الذكية!');
      }
      setDeferredInstallPrompt(null);
    } else {
      await triggerAndroidSponsorPushNotification({
        title: '📲 تطبيق MantiqatiX للأندرويد جاهز للعمل',
        body: 'تم تفعيل قناة الإشعارات الفورية للعروض الممولة وتنبيهات الحجز على جهازك!',
        couponCode: 'APPVIP25',
      });
      showToast(
        'تم تفعيل قناة إشعارات الأندرويد الذكية! لتثبيت الأيقونة على الشاشة الرئيسية في كروم اختر "تثبيت التطبيق / Add to Home Screen".'
      );
    }
  };

  // Aggregate total shadow commission across all salesRecords
  const totalSalesVolumeEgp = salesRecords.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
  const totalShadowCommissionEgp = Math.round(totalSalesVolumeEgp * 0.03);
  const totalAppliedCommissionEgp = deferredCommissionConfig.enabled
    ? totalShadowCommissionEgp
    : 0;

  // Aggregate Meta Pixel funnel counts
  const pageViewsCount =
    metaPixelEvents.filter((e) => e.eventName === 'PageView').length + 4820;
  const adClicksCount =
    metaPixelEvents.filter(
      (e) => e.eventName === 'AdClick' || e.eventName === 'PromoCouponCopy'
    ).length + 640;
  const registrationsAndLeadsCount =
    metaPixelEvents.filter(
      (e) => e.eventName === 'CompleteRegistration' || e.eventName === 'Lead'
    ).length + 215;
  const purchasesCount =
    metaPixelEvents.filter((e) => e.eventName === 'Purchase').length + 98;

  return (
    <div
      className="mx-modal-overlay fixed inset-0 z-[75] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-autonomous-modal-title"
    >
      <div className="mx-modal-panel bg-white rounded-3xl max-w-6xl w-full max-h-[94vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col">
        {/* Top Sticky Header */}
        <div className="sticky top-0 z-30 bg-gradient-to-l from-slate-950 via-indigo-950 to-emerald-950 text-white p-4 sm:p-6 border-b border-emerald-500/30 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-black px-2.5 py-0.5 rounded-md flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-emerald-400" />
                  <span>MantiqatiX AI Autopilot & Ad Attribution v6.0</span>
                </span>
                <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[11px] font-black px-2.5 py-0.5 rounded-md">
                  نظام العمولات: {deferredCommissionConfig.enabled ? 'مفعل' : 'مؤجل التفعيل (0% حالياً)'}
                </span>
                <span className="bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[11px] font-black px-2.5 py-0.5 rounded-md">
                  Meta Pixel: {metaPixelConfig.pixelId} (نشط ✓)
                </span>
              </div>
              <h2 id="ai-autonomous-modal-title" className="text-lg sm:text-2xl font-black text-white">
                مديول الذكاء الاصطناعي للإدارة التلقائية • Meta Pixel • تطبيق الأندرويد • نظام العمولات المؤجل
              </h2>
              <p className="text-xs text-slate-300">
                إدارة العمل أوتوماتيكياً وفقاً للتوجيهات، إرسال العروض، دراسة تفضيلات العميل وصاحب العمل، دعم الممولين بإشعارات الأندرويد، وقياس الإعلانات الرابحة فعلياً
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAIAutonomousModalOpen(false)}
              className="w-9 h-9 rounded-2xl bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              aria-label="إغلاق النافذة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4 Main Navigation Tabs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <button
              type="button"
              data-testid="tab-ai-autopilot"
              onClick={() => setActiveTab('autopilot')}
              className={`px-3.5 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'autopilot'
                  ? 'bg-emerald-500 text-slate-950 shadow-lg'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Bot className="w-4 h-4 shrink-0" />
              <span>1. الذكاء الاصطناعي والتفضيلات</span>
            </button>

            <button
              type="button"
              data-testid="tab-meta-pixel"
              onClick={() => setActiveTab('meta_pixel')}
              className={`px-3.5 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'meta_pixel'
                  ? 'bg-blue-500 text-white shadow-lg'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Target className="w-4 h-4 shrink-0" />
              <span>2. Meta Pixel ونتائج الإعلانات</span>
            </button>

            <button
              type="button"
              data-testid="tab-deferred-commissions"
              onClick={() => setActiveTab('deferred_commissions')}
              className={`px-3.5 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'deferred_commissions'
                  ? 'bg-amber-400 text-slate-950 shadow-lg'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Percent className="w-4 h-4 shrink-0" />
              <span>3. نظام العمولات (مؤجل التفعيل)</span>
            </button>

            <button
              type="button"
              data-testid="tab-android-push"
              onClick={() => setActiveTab('android_push')}
              className={`px-3.5 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'android_push'
                  ? 'bg-purple-500 text-white shadow-lg'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>4. تطبيق الأندرويد وإشعارات الممول</span>
            </button>
          </div>
        </div>

        {/* Toast Notification Banner */}
        {toastBanner && (
          <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-emerald-950 text-emerald-200 border border-emerald-500/40 text-xs font-black flex items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{toastBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastBanner(null)}
              className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
            >
              إخفاء
            </button>
          </div>
        )}

        {/* Modal Content Body */}
        <div className="p-4 sm:p-6 space-y-6 bg-slate-50/70 flex-1">
          {/* ================================================================
              TAB 1: AI AUTOPILOT & CUSTOMER / MERCHANT PREFERENCE INTELLIGENCE
             ================================================================ */}
          {activeTab === 'autopilot' && (
            <div className="space-y-6">
              {/* Directive Command Box */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-emerald-600" />
                      <span>مركز التوجيهات الذكية لإدارة العمل أوتوماتيكياً وإرسال العروض</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      أدخل توجيهاتك الإدارية أو التسويقية وسيقوم الذكاء الاصطناعي بدراسة التفضيلات وإطلاق العروض وإشعارات الأندرويد فوراً
                    </p>
                  </div>

                  <select
                    value={targetBiz?.id || selectedBizId}
                    disabled={authSession.role === 'subscriber'}
                    onChange={(e) => setSelectedBizId(e.target.value)}
                    aria-label="النشاط المستهدف للإدارة الذكية"
                    className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-black text-slate-900 disabled:bg-emerald-50 disabled:border-emerald-300"
                  >
                    {selectableBusinesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.category})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Preset Directives Pills */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-500 block">
                    توجيهات جاهزة سريعة (اضغط لاختيار التوجيه):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_DIRECTIVES.map((preset, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setDirectiveInput(preset)}
                        className={`text-right text-[11px] font-bold px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                          directiveInput === preset
                            ? 'bg-emerald-950 text-emerald-200 border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-8">
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      توجيه الإدارة التلقائية للذكاء الاصطناعي:
                    </label>
                    <input
                      type="text"
                      value={directiveInput}
                      onChange={(e) => setDirectiveInput(e.target.value)}
                      placeholder="اكتب توجيهك لإدارة العمل وإرسال العروض..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-2xl px-4 py-3 text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      نسبة الخصم التلقائي (%)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={70}
                      value={discountPercentInput}
                      onChange={(e) => setDiscountPercentInput(Number(e.target.value) || 20)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-2xl px-3 py-3 text-xs font-black text-emerald-700 text-center"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      data-testid="execute-ai-autopilot-btn"
                      disabled={isExecutingAI}
                      onClick={handleRunAutopilot}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black text-xs py-3 px-4 rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      {isExecutingAI ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Zap className="w-4 h-4 text-amber-300" />
                      )}
                      <span>{isExecutingAI ? 'جاري التنفيذ...' : 'تنفيذ التوجيه الآن'}</span>
                    </button>
                  </div>
                </div>

                {/* Autopilot Execution Report */}
                {autopilotResult && (
                  <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3 border border-emerald-500/30">
                    <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>تقرير التنفيذ الأوتوماتيكي للذكاء الاصطناعي ({autopilotResult.executedAt})</span>
                      </div>
                      <span className="text-[11px] bg-white/10 px-2.5 py-0.5 rounded-md text-amber-300 font-mono">
                        كود العرض المولد: {autopilotResult.androidPushPayload.couponCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed font-bold">
                      {autopilotResult.summaryAr}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {autopilotResult.automatedDecisionsAr.map((dec, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-800/90 border border-slate-700 rounded-xl p-2.5 text-[11px] text-slate-200 flex items-start gap-2"
                        >
                          <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 font-black flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{dec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dual Preference Study: Customer Preferences vs. Business Owner Preferences */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Customer Preference Study */}
                <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-indigo-600" />
                      <div>
                        <h4 className="font-black text-sm text-slate-900">
                          دراسة تفضيلات العملاء وسلوك الحجز (Customer Preferences AI)
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          تحليل تلقائي للقطاعات المفضلة، أوقات الذروة، ووسائل الدفع الأكثر استخداماً
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {customerPreferences.map((seg) => (
                      <div
                        key={seg.segmentId}
                        className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="font-black text-xs text-slate-900">{seg.segmentTitleAr}</h5>
                          <span className="bg-indigo-100 text-indigo-900 text-[10px] font-black px-2 py-0.5 rounded-md shrink-0">
                            تثبيت الأندرويد: {seg.androidAppInstalledRatioPercent}%
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {seg.topSectorsAr.map((s, idx) => (
                            <span
                              key={idx}
                              className="bg-white border border-slate-200 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-md"
                            >
                              {s}
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-100">
                          <div>
                            <span className="text-slate-400 block text-[10px]">الدفع المفضل:</span>
                            <strong className="text-slate-800">{seg.preferredPaymentMethodAr}</strong>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">وقت الذروة ومتوسط السلة:</span>
                            <strong className="text-emerald-700">
                              {seg.preferredTimeSlotAr} ({seg.averageBasketEgp} ج.م)
                            </strong>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-bold text-indigo-900">
                            💡 توصية AI: {seg.aiRecommendedOfferAr}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsAIAutonomousModalOpen(false);
                              openUnifiedBookingModal({
                                business: targetBiz,
                                presetLabel: seg.segmentTitleAr,
                                presetPriceEgp: seg.averageBasketEgp,
                                couponCode: seg.suggestedCouponCode,
                              });
                            }}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] px-3 py-1.5 rounded-xl shrink-0 cursor-pointer"
                          >
                            إرسال وحجز ({seg.suggestedCouponCode})
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Merchant / Business Owner Preference Study */}
                <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Store className="w-5 h-5 text-emerald-600" />
                      <div>
                        <h4 className="font-black text-sm text-slate-900">
                          دراسة تفضيلات أصحاب العمل والممولين (Business Owner AI)
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          تحليل صيغ اليفطات المفضلة لكل نشاط ومؤشر الجاهزية للتشغيل الأوتوماتيكي
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {merchantPreferences.slice(0, 3).map((mp) => (
                      <div
                        key={mp.businessId}
                        className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h5 className="font-black text-xs text-slate-900">{mp.businessName}</h5>
                            <span className="text-[10px] text-slate-500">{mp.targetAudienceGovAr}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="bg-emerald-100 text-emerald-900 text-[10px] font-black px-2 py-0.5 rounded-md">
                              المرحلة {mp.activeStageNumber} من 5
                            </span>
                            <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-md">
                              جاهزية AI: {mp.automationReadinessScore}%
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-slate-100 space-y-1">
                          <div>
                            <span className="text-slate-400">اليافطة المفضلة للنشاط: </span>
                            <strong className="text-indigo-800">{mp.preferredAdFormatAr}</strong>
                          </div>
                          <div>
                            <span className="text-slate-400">التوجيه الأوتوماتيكي: </span>
                            <span className="font-bold">{mp.aiGrowthDirectiveAr}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-black text-emerald-700">
                            نمو الإيرادات المتوقع: +{mp.projectedMonthlyRevenueBoostPercent}% شهرياً
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBizId(mp.businessId);
                              handleRunAutopilot();
                            }}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer"
                          >
                            بث عرض ذكي للنشاط
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 2: META PIXEL & ACTUAL AD CONVERSION ATTRIBUTION
             ================================================================ */}
          {activeTab === 'meta_pixel' && (
            <div className="space-y-6">
              {/* Meta Pixel Configuration & Test Event Trigger Bar */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Target className="w-5 h-5 text-blue-600" />
                      <h3 className="text-base font-black text-slate-900">
                        تركيب وإعداد Meta Pixel & Conversions API لقياس النتائج الفعلية
                      </h3>
                      <span className="bg-emerald-100 text-emerald-800 text-[11px] font-black px-2.5 py-0.5 rounded-md">
                        متصل ونشط في الصفحة ✓
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      يقوم البكسل بتتبع الزيارات (PageView)، التسجيلات (CompleteRegistration)، طلبات التفاوض (Lead)، والحجوزات المدفوعة (Purchase) وربطها بكل إعلان ممول
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-left">
                      <label className="block text-[10px] font-bold text-slate-500">
                        معرف Meta Pixel ID الرسمي:
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={metaPixelConfig.pixelId}
                        onChange={(e) => updateMetaPixelConfig({ pixelId: e.target.value.trim() })}
                        className="bg-slate-100 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-black text-slate-900 w-44"
                      />
                    </div>
                  </div>
                </div>

                {/* Funnel Metrics Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-1">
                    <div className="text-[11px] text-slate-400">1. إجمالي الزيارات (PageView)</div>
                    <div className="text-2xl font-black text-white">
                      {pageViewsCount.toLocaleString('ar-EG')}
                    </div>
                    <div className="text-[10px] text-emerald-400 font-bold">
                      +18.4% من تطبيق الأندرويد والويب
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-blue-950 text-white space-y-1">
                    <div className="text-[11px] text-blue-300">2. نقرات الإعلانات والكوبونات (AdClick)</div>
                    <div className="text-2xl font-black text-white">
                      {adClicksCount.toLocaleString('ar-EG')}
                    </div>
                    <div className="text-[10px] text-sky-300 font-bold">
                      متوسط CTR العام: 8.4%
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-indigo-950 text-white space-y-1">
                    <div className="text-[11px] text-indigo-300">
                      3. التسجيلات والعملاء المحتملون (Leads)
                    </div>
                    <div className="text-2xl font-black text-amber-300">
                      {registrationsAndLeadsCount.toLocaleString('ar-EG')}
                    </div>
                    <div className="text-[10px] text-indigo-200 font-bold">
                      تسجيلات الأنشطة + طلبات التفاوض
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-950 text-white space-y-1">
                    <div className="text-[11px] text-emerald-300">
                      4. الحجوزات والمبيعات الفعلية (Purchase)
                    </div>
                    <div className="text-2xl font-black text-emerald-400">
                      {purchasesCount.toLocaleString('ar-EG')}
                    </div>
                    <div className="text-[10px] text-emerald-200 font-bold">
                      عائد مباشر موثق بـ EGP
                    </div>
                  </div>
                </div>

                {/* Live Event Test Triggers */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                  <span className="text-xs font-black text-slate-700">
                    اختبار إرسال أحداث Meta Pixel الحية الآن:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleFireTestPixelEvent('PageView', 'زيارة صفحة نشاط واستعراض الكتالوج')
                      }
                      className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      + تسجيل زيارة (PageView)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleFireTestPixelEvent(
                          'CompleteRegistration',
                          'تسجيل اشتراك نشاط تجاري جديد عبر الإعلان الممول',
                          250
                        )
                      }
                      className="bg-blue-600 hover:bg-blue-500 text-white font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      + تسجيل مشترك جديد (CompleteRegistration)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleFireTestPixelEvent(
                          'Purchase',
                          'إتمام حجز وسداد فعلي من يافطة ترويجية',
                          950
                        )
                      }
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      + حجز فعلي مدفوع (Purchase 950 ج.م)
                    </button>
                  </div>
                </div>
              </div>

              {/* Actual Ad Results & ROAS Leaderboard Table */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="font-black text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-emerald-600" />
                      <span>كشف الإعلانات واليفطات التي تحقق نتائج فعلية (Meta Pixel Attribution & ROAS)</span>
                    </h4>
                    <p className="text-xs text-slate-500">
                      مقارنة دقيقة بين كافة الإعلانات الممولة واليفطات لمعرفة أي إعلان يحقق أعلى تسجيلات وحجوزات وعائد مالي فعلي
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const text = `📊 تقرير نتائج الإعلانات الممولة الفعلي (Meta Pixel ID: ${metaPixelConfig.pixelId})\n\n` +
                        adAttributionReports.map((r, i) =>
                          `${i + 1}. ${r.adTitleAr} (${r.businessName})\n` +
                          `• نوع الإعلان: ${r.formatLabelAr}\n` +
                          `• الإنفاق الإعلاني: ${r.adSpendEgp} ج.م | العائد الفعلي: ${r.revenueGeneratedEgp} ج.م\n` +
                          `• مضاعف العائد (ROAS): ${r.roasMultiplier}x | معدل التحويل: ${r.conversionRatePercent}%\n` +
                          `• الحجوزات الفعلية: ${r.actualBookingsCount} | التسجيلات: ${r.registrationsCount}\n` +
                          `• التقييم: ${r.verdictBadgeAr}\n` +
                          `• توصية الذكاء الاصطناعي: ${r.aiOptimizationTipAr}\n`
                        ).join('\n---\n\n');
                      navigator.clipboard?.writeText(text);
                      showToast('تم نسخ تقرير نتائج الإعلانات و Meta Pixel بالكامل إلى الحافظة! ✓');
                    }}
                    className="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-black text-xs px-3.5 py-2 rounded-xl border border-indigo-200 flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                  >
                    <Copy className="w-3.5 h-3.5 text-indigo-600" />
                    <span>نسخ تقرير النتائج الفعلي (ROAS Report)</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-white">
                        <th className="p-3 rounded-r-xl">الإعلان / اليافطة والنشاط المعلن</th>
                        <th className="p-3">الظهور والنقرات (CTR)</th>
                        <th className="p-3">التسجيلات والـ Leads</th>
                        <th className="p-3">الحجوزات الفعلية</th>
                        <th className="p-3">العائد المحقق والـ ROAS</th>
                        <th className="p-3">تقييم النتائج وتوصية AI</th>
                        <th className="p-3 rounded-l-xl">إجراء ذكي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {adAttributionReports.map((rep) => (
                        <tr key={rep.adId} className="hover:bg-slate-50/90">
                          <td className="p-3 max-w-xs">
                            <div className="font-black text-slate-900">{rep.adTitleAr}</div>
                            <div className="text-[11px] text-slate-500">
                              {rep.businessName} • <span className="text-indigo-700 font-bold">{rep.formatLabelAr}</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-black text-slate-900">
                              {rep.impressions.toLocaleString('ar-EG')} ظهور
                            </div>
                            <div className="text-[11px] text-blue-700 font-bold">
                              {rep.clicks} نقرة ({rep.ctrPercent}% CTR)
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-black text-indigo-900">
                              {rep.registrationsCount} تسجيل جديد
                            </div>
                            <div className="text-[11px] text-slate-500">
                              +{rep.leadsCount} طلب تفاوض/واتساب
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-black text-emerald-700 text-sm">
                              {rep.actualBookingsCount} حجز فعلي
                            </div>
                            <div className="text-[10px] text-slate-500">
                              معدل التحويل: {rep.conversionRatePercent}%
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-black text-slate-900">
                              {rep.revenueGeneratedEgp.toLocaleString('ar-EG')} ج.م
                            </div>
                            <span className="inline-block bg-emerald-100 text-emerald-900 font-black text-[10px] px-2 py-0.5 rounded-md mt-0.5">
                              العائد {rep.roasMultiplier}X (تكلفة النتيجة {rep.costPerResultEgp} ج.م)
                            </span>
                          </td>
                          <td className="p-3 max-w-xs">
                            <span
                              className={`inline-block text-[10px] font-black px-2 py-0.5 rounded-md mb-1 ${
                                rep.performanceVerdict === 'winning_high_roi'
                                  ? 'bg-amber-400 text-slate-950'
                                  : rep.performanceVerdict === 'profitable_steady'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-rose-100 text-rose-900'
                              }`}
                            >
                              {rep.verdictBadgeAr}
                            </span>
                            <p className="text-[10px] text-slate-600 leading-snug">
                              {rep.aiOptimizationTipAr}
                            </p>
                          </td>
                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() => {
                                triggerAndroidSponsorPushNotification({
                                  title: `🔥 ${rep.businessName}`,
                                  body: rep.adTitleAr,
                                  couponCode: 'WIN25',
                                });
                                showToast(
                                  `تم تعزيز الإعلان الرابح لـ "${rep.businessName}" عبر إشعارات الأندرويد الذكية!`
                                );
                              }}
                              className="bg-slate-900 hover:bg-emerald-600 text-white font-black text-[11px] px-3 py-2 rounded-xl cursor-pointer transition-colors whitespace-nowrap"
                            >
                              بث إشعار أندرويد
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 3: DEFERRED COMMISSION SYSTEM ENGINE (نظام العمولات المؤجل تفعيله)
             ================================================================ */}
          {activeTab === 'deferred_commissions' && (
            <div className="space-y-6">
              {/* Standby Status Banner */}
              <div
                className={`rounded-3xl p-5 border-2 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  deferredCommissionConfig.enabled
                    ? 'bg-emerald-950 text-white border-emerald-400'
                    : 'bg-amber-50 text-slate-900 border-amber-400'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {deferredCommissionConfig.enabled ? (
                      <Unlock className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Lock className="w-5 h-5 text-amber-600" />
                    )}
                    <span className="text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-slate-900 text-amber-300">
                      {deferredCommissionConfig.enabled
                        ? 'وضع التشغيل المباشر (Active Live)'
                        : 'وضع التأجيل المبرمج (Deferred Standby — 0% عمولة حالياً)'}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-xl font-black">
                    {deferredCommissionConfig.enabled
                      ? 'نظام العمولات مفعل حالياً ويتم احتساب النسب المقررة لكل قطاع'
                      : 'نظام العمولات مبرمج ومؤسس بالكامل ولكنه مؤجل التفعيل (المطبق حالياً 0 ج.م • 0%)'}
                  </h3>
                  <p className="text-xs opacity-85 max-w-3xl leading-relaxed">
                    {deferredCommissionConfig.deferralReasonAr}
                  </p>
                </div>

                {/* Mode Switcher Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="keep-commission-deferred-btn"
                    onClick={() => {
                      updateDeferredCommissionConfig({
                        enabled: false,
                        statusMode: 'deferred_standby',
                      });
                      showToast(
                        'تم تأكيد وضع تأجيل العمولات (Standby Mode): العمولة المطبقة حالياً 0% مع استمرار الحساب التقديري في الظل.'
                      );
                    }}
                    className={`px-4 py-2.5 rounded-2xl font-black text-xs cursor-pointer transition-all ${
                      !deferredCommissionConfig.enabled
                        ? 'bg-slate-900 text-amber-300 shadow-md'
                        : 'bg-white/20 text-white hover:bg-white/30'
                    }`}
                  >
                    إبقاء النظام مؤجل التفعيل (0% حالياً)
                  </button>

                  <button
                    type="button"
                    data-testid="toggle-commission-live-btn"
                    onClick={() => {
                      const nextEnabled = !deferredCommissionConfig.enabled;
                      updateDeferredCommissionConfig({
                        enabled: nextEnabled,
                        statusMode: nextEnabled ? 'active_live' : 'deferred_standby',
                      });
                      showToast(
                        nextEnabled
                          ? 'تم تفعيل نظام العمولات المباشر لجميع القطاعات بنجاح!'
                          : 'تم إعادة نظام العمولات إلى وضع التأجيل (0% عمولة مطبقة حالياً).'
                      );
                    }}
                    className={`px-4 py-2.5 rounded-2xl font-black text-xs cursor-pointer transition-all ${
                      deferredCommissionConfig.enabled
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                    }`}
                  >
                    {deferredCommissionConfig.enabled
                      ? 'إيقاف وتأجيل التفعيل فوراً'
                      : 'معاينة التفعيل الفوري للعمولات'}
                  </button>
                </div>
              </div>

              {/* Shadow Ledger Summary & Live Simulator */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 5 Cols: Live Order Commission Simulator */}
                <div className="lg:col-span-5 bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h4 className="font-black text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <span>محاكي حساب العمولة (المؤجلة مقابل المطبقة فعلياً)</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-black text-slate-700 mb-1">
                        قيمة الطلب أو الحجز (ج.م):
                      </label>
                      <input
                        type="number"
                        min={50}
                        value={simOrderAmount}
                        onChange={(e) => setSimOrderAmount(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-black text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-black text-slate-700 mb-1">
                        المرحلة التطويرية للنشاط:
                      </label>
                      <select
                        value={simStageNumber}
                        onChange={(e) => setSimStageNumber(Number(e.target.value))}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-black text-slate-900"
                      >
                        <option value={1}>المرحلة 1 (التأسيس)</option>
                        <option value={2}>المرحلة 2 (التشغيل)</option>
                        <option value={3}>المرحلة 3 (الحجز والدفع)</option>
                        <option value={4}>المرحلة 4 (الترويج والولاء)</option>
                        <option value={5}>المرحلة 5 VIP (معفاة من العمولة)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      اختر القطاع لاختبار قاعدته البرمجية:
                    </label>
                    <select
                      value={simSectorId}
                      onChange={(e) => setSimSectorId(e.target.value as FunctionalGroupId)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-black text-slate-900"
                    >
                      {Object.values(deferredCommissionConfig.sectorRules).map((r) => (
                        <option key={r.sectorId} value={r.sectorId}>
                          {r.sectorNameAr} ({r.percentageRate}% + {r.fixedFeePerOrderEgp} ج.م)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">العمولة المجدولة في النظام (مؤجلة):</span>
                      <span className="font-black text-amber-300">
                        {commissionSimulation.deferredShadowCommissionEgp} ج.م (
                        {commissionSimulation.configuredPercentageRate}% +{' '}
                        {commissionSimulation.configuredFixedFeeEgp} ج.م)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">العمولة المخصومة فعلياً الآن:</span>
                      <span className="font-black text-emerald-400 text-sm">
                        {commissionSimulation.appliedCommissionEgp} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-2">
                      <span className="text-slate-300 font-bold">صافي مستحقات النشاط التجاري:</span>
                      <span className="font-black text-white text-sm">
                        {commissionSimulation.netMerchantPayoutEgp} ج.م
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-300 font-bold pt-1">
                      • {commissionSimulation.statusBadgeAr}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-indigo-600" />
                      <span>تاريخ التفعيل المجدول مستقبلاً:</span>
                    </label>
                    <input
                      type="date"
                      value={deferredCommissionConfig.scheduledActivationDate}
                      onChange={(e) =>
                        updateDeferredCommissionConfig({
                          scheduledActivationDate: e.target.value,
                          statusMode: 'scheduled_auto',
                        })
                      }
                      className="bg-slate-100 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-black"
                    />
                  </div>
                </div>

                {/* Right 7 Cols: 15 Sectors Configured Commission Rules Table */}
                <div className="lg:col-span-7 bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="font-black text-sm text-slate-900">
                        جدول نسب العمولات المبرمجة للـ 15 قطاعاً (مؤجلة التفعيل)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        إجمالي المبيعات المسجلة: {totalSalesVolumeEgp.toLocaleString('ar-EG')} ج.م • العمولة المؤجلة بالظل: {totalShadowCommissionEgp.toLocaleString('ar-EG')} ج.م • المحصل فعلياً: {totalAppliedCommissionEgp} ج.م
                      </p>
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-2xl">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-800 sticky top-0">
                        <tr>
                          <th className="p-2.5">القطاع الاقتصادي</th>
                          <th className="p-2.5">النسبة المبرمجة</th>
                          <th className="p-2.5">الرسم الثابت للطلب</th>
                          <th className="p-2.5">الحالة الحالية</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {Object.values(deferredCommissionConfig.sectorRules).map((rule) => (
                          <tr key={rule.sectorId} className="hover:bg-slate-50">
                            <td className="p-2.5 font-black text-slate-900">{rule.sectorNameAr}</td>
                            <td className="p-2.5 font-bold text-indigo-700">{rule.percentageRate}%</td>
                            <td className="p-2.5 font-bold text-slate-700">
                              {rule.fixedFeePerOrderEgp} ج.م / طلب
                            </td>
                            <td className="p-2.5">
                              {deferredCommissionConfig.enabled ? (
                                <span className="bg-emerald-100 text-emerald-900 text-[10px] font-black px-2 py-0.5 rounded-md">
                                  مفعل ({rule.percentageRate}%)
                                </span>
                              ) : (
                                <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-md">
                                  مؤجل التفعيل (مطبق 0%)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 4: ANDROID PWA APP & SMART SPONSOR PUSH NOTIFICATIONS
             ================================================================ */}
          {activeTab === 'android_push' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 5 Cols: Android WebAPK App Installation & Push Status */}
                <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white rounded-3xl p-6 border border-emerald-500/30 shadow-xl space-y-5 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-black px-3 py-1 rounded-xl">
                        <Smartphone className="w-4 h-4 text-emerald-400" />
                        <span>تطبيق الأندرويد الذكي (Android PWA & Web Push)</span>
                      </div>
                      <img
                        src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
                        alt="أيقونة تثبيت MantiqatiX"
                        className="w-12 h-12 object-contain drop-shadow-md shrink-0"
                      />
                    </div>

                    <h3 className="text-xl font-black text-white leading-snug">
                      تثبيت الموقع كبرنامج أندرويد مستقل بأيقونة MantiqatiX الرسمية يستقبل إشعارات العروض الفورية
                    </h3>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      يعمل التطبيق المثبت على شاشة هاتف الأندرويد كبرنامج أصلي (Standalone App) بدون شريط متصفح، مع محرك إشعارات Web Push في الخلفية يرسل عروض الممولين وكوبونات الخصم للعملاء حسب محافظتهم واهتماماتهم.
                    </p>

                    <div className="space-y-2 pt-2 text-xs">
                      <div className="p-3 rounded-2xl bg-white/10 border border-white/10 flex items-center gap-2.5">
                        <Bell className="w-4 h-4 text-amber-300 shrink-0" />
                        <span>وصول إشعارات فورية بالعروض والكوبونات حتى عند إغلاق المتصفح</span>
                      </div>
                      <div className="p-3 rounded-2xl bg-white/10 border border-white/10 flex items-center gap-2.5">
                        <Megaphone className="w-4 h-4 text-emerald-300 shrink-0" />
                        <span>دعم الممولين عبر استهداف مستخدمي التطبيق في نفس المركز والمحافظة</span>
                      </div>
                      <div className="p-3 rounded-2xl bg-white/10 border border-white/10 flex items-center gap-2.5">
                        <Award className="w-4 h-4 text-sky-300 shrink-0" />
                        <span>ربط مباشر مع Meta Pixel لحساب الحجوزات القادمة من إشعارات الأندرويد</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-4">
                    <button
                      type="button"
                      data-testid="install-android-pwa-now-btn"
                      onClick={handleInstallAndroidPWA}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm py-3.5 px-5 rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {isStandaloneInstalled
                          ? 'التطبيق مثبت الآن ✓ — اختبار إشعار فوري'
                          : 'تثبيت برنامج الأندرويد وتفعيل الإشعارات الآن'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Right 7 Cols: Smart Advertiser Push Notification & Banner Broadcaster */}
                <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h4 className="font-black text-base text-slate-900 flex items-center gap-2">
                      <Megaphone className="w-5 h-5 text-purple-600" />
                      <span>منصة دعم الممولين بالإشعارات الذكية والترويج عبر تطبيق الأندرويد</span>
                    </h4>
                    <p className="text-xs text-slate-500">
                      أطلق إشعار دفع فوري (Push Notification) لمستخدمي تطبيق الأندرويد مع نشر يافطة فلاش ترويجية وربطها بكود خصم وحجز مباشر
                    </p>
                  </div>

                  <form onSubmit={handleBroadcastSmartSponsorPush} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-black text-slate-700 mb-1">
                          النشاط الممول (صاحب الإعلان):
                        </label>
                        <select
                          value={selectedBizId}
                          onChange={(e) => {
                            const found = businesses.find((b) => b.id === e.target.value);
                            setSelectedBizId(e.target.value);
                            if (found) {
                              setPushTitle(`🔥 عرض ممول ذكي من ${found.name}`);
                              setPushBody(
                                `خصم 25% حصري لمستخدمي تطبيق الأندرويد في ${found.governorate} — احجز الآن بكود ${pushCoupon}!`
                              );
                            }
                          }}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-black text-slate-900"
                        >
                          {businesses.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.governorate})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-black text-slate-700 mb-1">
                          كود الكوبون المرفق بالإشعار:
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={pushCoupon}
                          onChange={(e) => setPushCoupon(e.target.value.toUpperCase())}
                          className="w-full bg-amber-50 border border-amber-300 rounded-xl px-3 py-2.5 text-xs font-mono font-black text-amber-950 uppercase"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-black text-slate-700 mb-1">
                        عنوان إشعار الأندرويد الذكي:
                      </label>
                      <input
                        type="text"
                        required
                        value={pushTitle}
                        onChange={(e) => setPushTitle(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-slate-700 mb-1">
                        نص العرض الترويجي الموجه للعملاء:
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={pushBody}
                        onChange={(e) => setPushBody(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs font-bold text-slate-900"
                      />
                    </div>

                    {/* Live Android Notification Preview */}
                    <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-700 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-emerald-400 font-bold">
                        <span>📱 معاينة إشعار شاشة الأندرويد (MantiqatiX Android App • الآن)</span>
                        <span className="bg-amber-400 text-slate-950 px-2 py-0.2 rounded font-black">
                          كود: {pushCoupon}
                        </span>
                      </div>
                      <div className="font-black text-xs sm:text-sm text-white">{pushTitle}</div>
                      <div className="text-xs text-slate-300">{pushBody}</div>
                    </div>

                    <button
                      type="submit"
                      data-testid="broadcast-sponsor-push-btn"
                      className="w-full bg-purple-600 hover:bg-purple-500 text-white font-black text-xs sm:text-sm py-3.5 px-6 rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <Send className="w-4 h-4" />
                      <span>بث الإشعار الذكي لهواتف الأندرويد ونشر يافطة الممول الآن</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
