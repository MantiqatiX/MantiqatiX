import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PromotionalSignageFormat,
  SIGNAGE_FORMAT_METADATA,
  calculateSignageCampaignPricing,
} from '../../utils/bookingPaymentEngine';
import {
  Megaphone,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
  Tag,
  Wallet,
  ShieldCheck,
  MapPin,
} from 'lucide-react';

export const AdRequestModal: React.FC = () => {
  const {
    adModalType,
    setAdModalType,
    businesses,
    currentBusiness,
    authSession,
    addAdRequest,
    addPromotionalSignageBanner,
    performWalletTransaction,
  } = useApp();

  const [signageFormat, setSignageFormat] = useState<PromotionalSignageFormat>('mega_highway_sign');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [businessName, setBusinessName] = useState(currentBusiness?.name || '');
  const [contactPhone, setContactPhone] = useState(currentBusiness?.ownerWhatsApp || '');
  const [durationDays, setDurationDays] = useState(15);
  const [discountPercent, setDiscountPercent] = useState<number>(20);
  const [couponCode, setCouponCode] = useState<string>('PROMO20');
  const [bookingPriceEgp, setBookingPriceEgp] = useState<number>(350);
  const [paymentOption, setPaymentOption] = useState<'instant_admin_grant' | 'wallet_balance' | 'review_request'>('instant_admin_grant');
  const [imageUrl, setImageUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (!adModalType) return null;

  const pricing = calculateSignageCampaignPricing(
    signageFormat,
    durationDays,
    Boolean(couponCode.trim())
  );

  const handleClose = () => {
    setAdModalType(null);
    setIsSubmitted(false);
    setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim() || !businessName.trim() || !contactPhone.trim()) {
      setErrorMsg('يرجى إدخال عنوان اليافطة/الإعلان، اسم النشاط المعلن، ورقم الهاتف للتواصل.');
      return;
    }

    const matchedBiz =
      businesses.find((b) => b.name === businessName.trim()) ||
      currentBusiness ||
      businesses[0];

    if (paymentOption === 'wallet_balance') {
      const wRes = performWalletTransaction({
        type: 'ad_payment',
        amount: pricing.finalBudgetEgp,
        description: `حجز ${SIGNAGE_FORMAT_METADATA[signageFormat].nameAr} لمدة ${durationDays} يوم`,
        paymentMethod: 'internal_ledger',
      });
      if (!wRes.success) {
        setErrorMsg(wRes.error || 'رصيد المحفظة غير كافٍ لسداد الحملة الإعلانية.');
        return;
      }
    }

    const resolvedImg =
      imageUrl.trim() ||
      matchedBiz?.coverUrl ||
      'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=1200&auto=format&fit=crop&q=80';

    addAdRequest({
      type: signageFormat === 'square_sponsored' ? 'sponsored_ad' : 'billboard_banner',
      title: title.trim(),
      description:
        description.trim() ||
        `${SIGNAGE_FORMAT_METADATA[signageFormat].nameAr} لـ ${businessName.trim()} عبر منصة MantiqatiX`,
      businessId:
        matchedBiz?.id || (authSession.role === 'subscriber' ? authSession.businessId : undefined),
      businessName: businessName.trim(),
      contactPhone: contactPhone.trim(),
      durationDays,
      budgetOrPrice: paymentOption === 'instant_admin_grant' ? 0 : pricing.finalBudgetEgp,
      imageUrl: resolvedImg,
    });

    // Also publish directly into the Promotional Signage Banners pool so user sees it live!
    addPromotionalSignageBanner({
      format: signageFormat,
      title: title.trim(),
      subtitle:
        description.trim() ||
        `عرض حصري مقدم من ${businessName.trim()} • احجز الآن واستفد من الخصم الفوري`,
      badgeText: `${SIGNAGE_FORMAT_METADATA[signageFormat].nameAr} • ${matchedBiz?.governorate || 'معتمد'}`,
      imageUrl: resolvedImg,
      businessId: matchedBiz?.id,
      businessName: businessName.trim(),
      functionalGroupId: matchedBiz?.functionalGroupId || 'dining',
      governorate: matchedBiz?.governorate || 'الدقهلية',
      discountPercent: discountPercent > 0 ? discountPercent : undefined,
      couponCode: couponCode.trim() ? couponCode.trim().toUpperCase() : undefined,
      bookingPresetLabel: title.trim(),
      bookingPriceEgp: bookingPriceEgp > 0 ? bookingPriceEgp : 350,
      stageNumber: 5,
      isVerifiedSubscriber: true,
    });

    setIsSubmitted(true);
  };

  return (
    <div
      className="mx-modal-overlay fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      dir="rtl"
      role="dialog"
      aria-modal="true"
    >
      <div className="mx-modal-panel bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl space-y-5 text-right relative max-h-[94vh] overflow-y-auto">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-5 left-5 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
          aria-label="إغلاق استوديو الإعلانات واليفطات"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-md font-black">
            <Megaphone className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-black text-lg sm:text-xl text-slate-900">
              استوديو الإعلانات الممولة واليفطات الترويجية الذكية
            </h2>
            <p className="text-xs text-slate-500">
              صمم يافطتك الإعلانية أو إعلانك الممول مع كود خصم ترويجي وزر حجز ودفع فوري بدون أي تعارض قطاعي.
            </p>
          </div>
        </div>

        {isSubmitted ? (
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-3xl p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-black text-lg text-emerald-950">
                تم تفعيل ونشر اليافطة الترويجية والإعلان الممول بنجاح!
              </h3>
              <p className="text-xs text-emerald-800 leading-relaxed">
                ظهرت يافطتك الآن في معرض اليفطات الترويجية وعمود الإعلانات الممولة مع إمكانية نسخ الكوبون والحجز والدفع المباشر.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-6 py-3 rounded-2xl cursor-pointer shadow-md"
            >
              مشاهدة اليافطة المنشورة الآن
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 4 Promotional Signage Formats */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-slate-800">
                1. اختر مقاس ونوع اليافطة الإعلانية أو الترويجية:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(SIGNAGE_FORMAT_METADATA) as PromotionalSignageFormat[]).map((fmt) => {
                  const meta = SIGNAGE_FORMAT_METADATA[fmt];
                  const isSelected = signageFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setSignageFormat(fmt)}
                      className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-xs">{meta.nameAr}</span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                            isSelected ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {meta.dailyRateEgp} ج.م / يوم
                        </span>
                      </div>
                      <p className={`text-[10px] ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                        {meta.placementDescriptionAr}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  اسم النشاط أو الجهة المعلنة <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="ad-businesses-list"
                  placeholder="اسم نشاطك أو شركتك..."
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold"
                />
                <datalist id="ad-businesses-list">
                  {businesses.map((b) => (
                    <option key={b.id} value={b.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  رقم الهاتف / الواتساب للتواصل <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="01012345678"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-right"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                عنوان اليافطة الترويجية أو الإعلان البارز <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="مثال: خصم 25% على كافة خدمات ومنتجات النشاط لفترة محدودة..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                النص الترويجي وتفاصيل العرض
              </label>
              <textarea
                rows={2}
                placeholder="اكتب تفاصيل العرض والمزايا التي يحصل عليها العميل عند الحجز..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold"
              />
            </div>

            {/* Promotional Coupon, Discount % & Direct Booking Price */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  نسبة الخصم (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-black text-rose-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  كود الكوبون الترويجي
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="PROMO20"
                  className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-mono font-black uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  سعر الحجز المباشر (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  value={bookingPriceEgp}
                  onChange={(e) => setBookingPriceEgp(Number(e.target.value))}
                  className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-black text-emerald-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  مدة الحملة الإعلانية
                </label>
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer"
                >
                  <option value={7}>7 أيام</option>
                  <option value={15}>15 يوماً (خصم 10%)</option>
                  <option value={30}>30 يوماً (خصم 20%)</option>
                </select>
              </div>
            </div>

            {/* Live Banner Preview */}
            <div className="rounded-2xl bg-slate-950 text-white p-4 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1 text-emerald-400 font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  معاينة حية لليافطة الترويجية: {SIGNAGE_FORMAT_METADATA[signageFormat].nameAr}
                </span>
                {discountPercent > 0 && (
                  <span className="bg-rose-600 text-white font-black px-2 py-0.5 rounded-lg text-[10px]">
                    خصم {discountPercent}%
                  </span>
                )}
              </div>
              <div className="font-black text-sm text-white">
                {title.trim() || `عرض خاص من ${businessName || 'نشاطك الموثق'}`}
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1">
                <span className="text-amber-300 font-mono font-bold">
                  {couponCode ? `كوبون: ${couponCode}` : 'بدون كوبون'}
                </span>
                <span className="text-emerald-300 font-black">
                  حجز فوري: {bookingPriceEgp} ج.م
                </span>
              </div>
            </div>

            {/* Payment & Activation Method */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentOption('instant_admin_grant')}
                className={`p-2.5 rounded-xl border text-xs font-black cursor-pointer ${
                  paymentOption === 'instant_admin_grant'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                منحة ترويجية مجانية (0 ج.م)
              </button>
              <button
                type="button"
                onClick={() => setPaymentOption('wallet_balance')}
                className={`p-2.5 rounded-xl border text-xs font-black cursor-pointer flex items-center justify-center gap-1 ${
                  paymentOption === 'wallet_balance'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>خصم من المحفظة ({pricing.finalBudgetEgp} ج.م)</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentOption('review_request')}
                className={`p-2.5 rounded-xl border text-xs font-black cursor-pointer ${
                  paymentOption === 'review_request'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                طلب اعتماد وسداد لاحق
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-slate-950 font-black text-xs shadow-lg cursor-pointer flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>نشر اليافطة الترويجية وتفعيل الحجز الآن</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
