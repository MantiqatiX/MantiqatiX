import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, SubscriptionPlanTier } from '../../types';
import {
  TrendingUp,
  DollarSign,
  Users,
  Target,
  Sparkles,
  Zap,
  CheckCircle2,
  Calendar,
  Share2,
  MessageCircle,
  CreditCard,
  Crown,
  Building,
  Rocket,
  ShieldCheck,
  Award,
  ArrowRight,
  X,
  PlusCircle,
  Percent,
} from 'lucide-react';
import { resolveBusinessLogo, formatPrice } from '../../utils/rules';

interface Props {
  business?: Business;
  onClose?: () => void;
}

export const MerchantGrowthEngineModal: React.FC<Props> = ({ business: propBiz, onClose }) => {
  const { currentBusiness, businesses, updateBusiness, performWalletTransaction, currentWallet } = useApp();
  const biz = propBiz || currentBusiness;

  // Growth Engine States
  const [targetFreeMerchants, setTargetFreeMerchants] = useState<number>(500);
  const [conversionRatePercent, setConversionRatePercent] = useState<number>(15);
  const [proPriceEgp] = useState<number>(500);
  const [vipPriceEgp] = useState<number>(1000);
  const [upgradePeriod, setUpgradePeriod] = useState<'monthly' | 'annual'>('annual');

  const [invitationPhone, setInvitationPhone] = useState('');
  const [invitationBizName, setInvitationBizName] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [upgradeSuccess, setUpgradeSuccess] = useState('');

  // Calculations
  const paidMerchantsCount = Math.round((targetFreeMerchants * conversionRatePercent) / 100);
  const regularProCount = Math.round(paidMerchantsCount * 0.7);
  const vipCount = Math.round(paidMerchantsCount * 0.3);

  const monthlyProRevenue = regularProCount * proPriceEgp;
  const monthlyVipRevenue = vipCount * vipPriceEgp;
  const totalMonthlyRevenue = monthlyProRevenue + monthlyVipRevenue;
  const projected90DayRevenue = totalMonthlyRevenue * 3;

  const handleInstantTierUpgrade = (tier: SubscriptionPlanTier, period: 'monthly' | 'annual') => {
    if (!biz) return;
    const fee =
      tier === 'advanced'
        ? period === 'annual'
          ? 10000
          : 1000
        : tier === 'regular'
        ? period === 'annual'
          ? 5000
          : 500
        : tier === 'starter'
        ? period === 'annual'
          ? 1000
          : 100
        : 0;

    const res = performWalletTransaction({
      type: 'ad_payment',
      amount: fee,
      description: `سداد قيمة اشتراك (${
        tier === 'advanced'
          ? 'الباقة المتقدمة VIP'
          : tier === 'regular'
          ? 'باقة التشغيل الذكي Pro'
          : tier === 'starter'
          ? 'الباقة الاقتصادية البداية'
          : 'الباقة المجانية'
      }) - نظام ${period === 'annual' ? 'سنوي' : 'شهري'}`,
    });

    if (res.success || fee === 0) {
      updateBusiness({
        ...biz,
        subscriptionTier: tier,
        isVerified: tier !== 'free',
      });
      setUpgradeSuccess(
        `تمت ترقية نشاط (${biz.name}) بنجاح إلى ${
          tier === 'advanced'
            ? 'باقة VIP'
            : tier === 'regular'
            ? 'باقة Pro'
            : tier === 'starter'
            ? 'الباقة الاقتصادية (100 ج.م)'
            : 'الباقة المجانية'
        }! 🎉`
      );
      setTimeout(() => setUpgradeSuccess(''), 4000);
    } else {
      setUpgradeSuccess(`تنبيه: ${res.error || 'يرجى شحن المحفظة لإتمام الاشتراك.'}`);
    }
  };

  const generateSalesInviteWhatsAppUrl = () => {
    const cleanPhone = invitationPhone.replace(/[^\d]/g, '');
    let text = `مرحباً بك من إدارة منصة MantiqatiX 👋\n\n`;
    text += `يسرنا دعوتك لتسجيل نشاطك التجاري (${invitationBizName || 'المحترم'}) مجاناً 100% في الدليل الرسمي للأنشطة والمنتجات.\n\n`;
    text += `🎁 *اختيارات الباقات الأربعة المتوفرة:*\n`;
    text += `1. الباقة المجانية: 0 ج.م / 0% عمولة سلة الواتساب.\n`;
    text += `2. الباقة الاقتصادية: 100 ج.م / شهرياً (75 صنف + إعلان ممول بالقصص).\n`;
    text += `3. باقة التشغيل Pro: 500 ج.م / شهرياً (Paymob + أدوات تشغيلية).\n`;
    text += `4. باقة الريادة VIP: 1,000 ج.م / شهرياً (أنظمة الأوتوماشن الـ 6 الكاملة).\n\n`;
    text += `🔗 سَجّل نشاطك مجاناً الآن في 10 ثوانٍ عبر الرابط:\n${window.location.origin}/?subscribe=true`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="w-full bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden font-sans" dir="rtl">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-indigo-900 p-5 sm:p-6 border-b border-amber-400/30 flex flex-col md:flex-row md:items-center justify-between gap-4 text-slate-950">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-950 text-amber-400 font-black flex items-center justify-center text-xl shadow-lg border border-amber-400/40 shrink-0">
            👑
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-slate-950">مركز النمو وتحقيق الدخل (100k EGP Growth Engine)</h2>
              <span className="bg-slate-950 text-amber-300 text-xs font-black px-3 py-0.5 rounded-full shadow-xs">
                خطة الـ 90 يوماً المعتمدة
              </span>
            </div>
            <p className="text-xs font-bold text-slate-900 mt-0.5">
              منظومة الاستقطاب السريع وترقية الأنشطة وحساب الأرباح المتكررة
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="self-end md:self-center bg-slate-950/20 hover:bg-slate-950 text-slate-950 hover:text-white p-2 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {upgradeSuccess && (
        <div className="bg-emerald-500 text-slate-950 font-black text-xs p-3 text-center animate-pulse">
          {upgradeSuccess}
        </div>
      )}

      <div className="p-4 sm:p-6 space-y-6">
        {/* Section 1: Live Interactive 90-Day Revenue Calculator */}
        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="font-black text-base text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-400" />
              <span>حاسبة مستهدف الـ 100 ألف جنيه خلال 3 أشهر (90-Day Revenue Simulator)</span>
            </h3>
            <span className="text-xs font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              نموذج الاشتراكات 0% عمولة
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Input Sliders */}
            <div className="space-y-4 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span className="text-slate-300">مستهدف الأنشطة المجانية (Free Onboarding):</span>
                  <span className="text-amber-400 font-mono font-black">{targetFreeMerchants} نشاط</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={1500}
                  step={50}
                  value={targetFreeMerchants}
                  onChange={(e) => setTargetFreeMerchants(parseInt(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span className="text-slate-300">نسبة التحويل للباقات المدفوعة (Conversion Rate):</span>
                  <span className="text-emerald-400 font-mono font-black">{conversionRatePercent}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={35}
                  step={1}
                  value={conversionRatePercent}
                  onChange={(e) => setConversionRatePercent(parseInt(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>

              <div className="text-[11px] text-slate-400 space-y-1 pt-1 border-t border-slate-800">
                <div className="flex justify-between">
                  <span>عدد الأنشطة المدفوعة المتوقعة:</span>
                  <span className="font-mono text-white font-bold">{paidMerchantsCount} نشاط</span>
                </div>
                <div className="flex justify-between">
                  <span>باقة التشغيل Pro (500 ج.م):</span>
                  <span className="font-mono text-amber-300">{regularProCount} نشاط</span>
                </div>
                <div className="flex justify-between">
                  <span>باقة الريادة VIP (1,000 ج.م):</span>
                  <span className="font-mono text-purple-300">{vipCount} نشاط</span>
                </div>
              </div>
            </div>

            {/* Calculated Results Display */}
            <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-4 rounded-xl border border-amber-400/30 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="text-xs text-slate-400 font-bold block">الدخل الشهري المتكرر المتوقع (MRR):</span>
                <div className="text-3xl font-black text-amber-400 font-mono">
                  {totalMonthlyRevenue.toLocaleString('ar-EG')} ج.م <span className="text-xs text-slate-400 font-normal">/ شهرياً</span>
                </div>
              </div>

              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-1">
                <span className="text-xs text-emerald-300 font-bold block">إجمالي الإيرادات المتوقعة في 90 يوماً:</span>
                <div className="text-2xl font-black text-emerald-400 font-mono">
                  {projected90DayRevenue.toLocaleString('ar-EG')} ج.م
                </div>
                <span className="text-[10px] text-slate-400 block">
                  {projected90DayRevenue >= 100000 ? '✅ تم تحقيق وتجاوز مستهدف الـ 100,000 ج.م بنجاح!' : '⚡ يرجى زيادة معدل الاستقطاب أو الترقية للوصول للهدف.'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Direct 1-Click Package Tier Upgrade Gateways */}
        {biz && (
          <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-black text-base text-white flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <span>بوابات الترقية الفورية لنشاطك الحالي ({biz.name})</span>
              </h3>
              <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setUpgradePeriod('monthly')}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                    upgradePeriod === 'monthly' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  شهري
                </button>
                <button
                  type="button"
                  onClick={() => setUpgradePeriod('annual')}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                    upgradePeriod === 'annual' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  سنوي (خصم شهرين) 🎉
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Tier 1: Free Tier */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center">
                    <h4 className="font-black text-xs text-slate-300">1. الباقة المجانية</h4>
                    <span className="bg-slate-800 text-slate-400 text-[9px] font-bold px-2 py-0.5 rounded-full">
                      مجاناً
                    </span>
                  </div>
                  <div className="text-base font-black text-white font-mono mt-1">
                    0 ج.م / دائم
                  </div>
                  <ul className="text-[11px] text-slate-400 space-y-1 mt-2 list-disc list-inside">
                    <li>حتى 25 صنف بالكتالوج</li>
                    <li>سلة مشتريات الواتساب 0% عمولة</li>
                    <li>كود QR دائم للنشاط</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => handleInstantTierUpgrade('free', 'monthly')}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] py-2 rounded-xl shadow-xs cursor-pointer mt-2"
                >
                  اختيار المجانية 🆓
                </button>
              </div>

              {/* Tier 2: Starter Tier (100 EGP) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border-2 border-emerald-500/40 hover:border-emerald-500 space-y-2.5 flex flex-col justify-between shadow-md">
                <div>
                  <div className="flex justify-between items-center">
                    <h4 className="font-black text-xs text-emerald-300">2. الباقة الاقتصادية البداية</h4>
                    <span className="bg-emerald-500/20 text-emerald-300 text-[9px] font-bold px-2 py-0.5 rounded-full">
                      100 ج.م 🔥
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                    <span className="text-xs text-slate-500 line-through font-mono">
                      {upgradePeriod === 'annual' ? '2,000 ج.م' : '200 ج.م'}
                    </span>
                    <span className="text-base font-black text-emerald-400 font-mono">
                      {upgradePeriod === 'annual' ? '1,000 ج.م / سنوياً' : '100 ج.م / شهرياً'}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md inline-block mt-1">
                    خصم 50% لفترة محدودة 🔥
                  </span>
                  <ul className="text-[11px] text-slate-300 space-y-1 mt-2 list-disc list-inside">
                    <li>حتى 75 صنف بالكتالوج</li>
                    <li>إعلان ممول بالقصص شهرياً</li>
                    <li>رابط مخصص + محفظة ائتمان 1,500 ج.م</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => handleInstantTierUpgrade('starter', upgradePeriod)}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] py-2 rounded-xl shadow-md cursor-pointer mt-2"
                >
                  ترقية للبداية (100 ج.م) ⚡
                </button>
              </div>

              {/* Tier 3: Pro Tier (500 EGP) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-400/60 space-y-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center">
                    <h4 className="font-black text-xs text-amber-300">3. باقة التشغيل Pro</h4>
                    <span className="bg-amber-400/20 text-amber-300 text-[9px] font-bold px-2 py-0.5 rounded-full">
                      الأكثر مبيعاً
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                    <span className="text-xs text-slate-500 line-through font-mono">
                      {upgradePeriod === 'annual' ? '10,000 ج.م' : '1,000 ج.م'}
                    </span>
                    <span className="text-base font-black text-amber-400 font-mono">
                      {upgradePeriod === 'annual' ? '5,000 ج.م / سنوياً' : '500 ج.م / شهرياً'}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded-md inline-block mt-1">
                    خصم 50% لفترة محدودة!
                  </span>
                  <ul className="text-[11px] text-slate-300 space-y-1 mt-2 list-disc list-inside">
                    <li>تفعيل Paymob والفيزا والمحافظ</li>
                    <li>حتى 180 صنف + ائتمان 5,000 ج.م</li>
                    <li>أدوات التشغيل + 3 إعلانات ممولة</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => handleInstantTierUpgrade('regular', upgradePeriod)}
                  className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] py-2 rounded-xl shadow-md cursor-pointer mt-2"
                >
                  ترقية لـ Pro (500 ج.م) 🚀
                </button>
              </div>

              {/* Tier 4: VIP Tier (1,000 EGP) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border-2 border-purple-500/40 hover:border-purple-500 space-y-2.5 flex flex-col justify-between shadow-lg">
                <div>
                  <div className="flex justify-between items-center">
                    <h4 className="font-black text-xs text-purple-300">4. باقة الريادة VIP</h4>
                    <span className="bg-purple-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full">
                      VIP الشاملة
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                    <span className="text-xs text-slate-500 line-through font-mono">
                      {upgradePeriod === 'annual' ? '20,000 ج.م' : '2,000 ج.م'}
                    </span>
                    <span className="text-base font-black text-purple-300 font-mono">
                      {upgradePeriod === 'annual' ? '10,000 ج.م / سنوياً' : '1,000 ج.م / شهرياً'}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md inline-block mt-1">
                    خصم 50% حصري!
                  </span>
                  <ul className="text-[11px] text-slate-300 space-y-1 mt-2 list-disc list-inside">
                    <li>حتى 500 صنف + 10 فروع وسلاسل</li>
                    <li>أنظمة الأوتوماشن الـ 6 الكاملة</li>
                    <li>8 إعلانات ممولة بالواجهة شهرياً</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => handleInstantTierUpgrade('advanced', upgradePeriod)}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-black text-[11px] py-2 rounded-xl shadow-md cursor-pointer mt-2"
                >
                  ترقية لـ VIP (1,000 ج.م) 👑
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Section 3: WhatsApp Invitation Generator for Sales Reps */}
        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="font-black text-base text-white flex items-center gap-2 border-b border-slate-800 pb-3">
            <Share2 className="w-5 h-5 text-emerald-400" />
            <span>مولد الدعوات السريعة لأصحاب الأنشطة عبر الواتساب (Sales Outreach Toolkit)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">اسم النشاط أو صاحب المحل:</label>
              <input
                type="text"
                value={invitationBizName}
                onChange={(e) => setInvitationBizName(e.target.value)}
                placeholder="مثال: مطعم الشرق"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">رقم هاتف الواتساب:</label>
              <input
                type="text"
                value={invitationPhone}
                onChange={(e) => setInvitationPhone(e.target.value)}
                placeholder="01010171770"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold font-mono"
              />
            </div>
            <div className="flex items-end">
              <a
                href={generateSalesInviteWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال دعوة التسجيل المجاني</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
