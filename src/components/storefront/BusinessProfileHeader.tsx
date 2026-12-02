import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { QRCodeModal } from '../common/QRCodeModal';
import { NonCompetingSponsoredAdsStrip } from '../common/NonCompetingSponsoredAdsStrip';
import { BusinessStorefrontMapCard } from './BusinessStorefrontMapCard';
import {
  DEFAULT_BUSINESS_COVER_URL,
  DEFAULT_BUSINESS_LOGO_URL,
  resolveBusinessCover,
  resolveBusinessLogo,
  getSectorDevelopmentBlueprint,
  getUnlockedSectorToolsForBusiness,
  generateSectorToolWhatsAppActionUrl,
  getDefaultMessagingPrivacyConfig,
  getMessagingPrivacyModeLabel,
} from '../../utils/rules';
import {
  MessageCircle,
  MapPin,
  Clock,
  Phone,
  CheckCircle2,
  Share2,
  Check,
  AlertTriangle,
  Ban,
  Sparkles,
  QrCode,
  ExternalLink,
  Mail,
  Globe,
  ShieldAlert,
  ArrowRight,
  Layers,
  Zap,
  Lock,
  Unlock,
  Calendar,
} from 'lucide-react';

interface BusinessProfileHeaderProps {
  children?: React.ReactNode;
}

export const BusinessProfileHeader: React.FC<BusinessProfileHeaderProps> = ({ children }) => {
  const {
    currentBusiness,
    setCurrentView,
    setIsSubscribeModalOpen,
    openSectorDevelopmentStudio,
    openMemberMessagingForTarget,
    addAdRequest,
    performWalletTransaction,
    openUnifiedBookingModal,
    businessActiveStages,
  } = useApp();
  const [copied, setCopied] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [showStorefrontMap, setShowStorefrontMap] = useState(false);

  // Cover Ad Modal State
  const [isCoverAdModalOpen, setIsCoverAdModalOpen] = useState(false);
  const [adTitleInput, setAdTitleInput] = useState('');
  const [adDurationDays, setAdDurationDays] = useState(7);
  const [adActivationSource, setAdActivationSource] = useState<'buyer_wallet' | 'admin_free'>('buyer_wallet');
  const [adSuccessMsg, setAdSuccessMsg] = useState<string | null>(null);

  const platformAdCover = resolveBusinessCover(currentBusiness);

  const slides = React.useMemo(() => {
    if (!currentBusiness) return [platformAdCover];
    const resolvedMainCover = resolveBusinessCover(currentBusiness);
    const merchantCovers =
      currentBusiness.coverImages && currentBusiness.coverImages.length > 0
        ? currentBusiness.coverImages
        : [resolvedMainCover];

    if (merchantCovers.length === 1) {
      return [merchantCovers[0], platformAdCover, platformAdCover];
    } else if (merchantCovers.length >= 2) {
      return [merchantCovers[0], merchantCovers[1], platformAdCover];
    }
    return [resolvedMainCover, platformAdCover, platformAdCover];
  }, [currentBusiness, platformAdCover]);

  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (!currentBusiness) {
    return (
      <div className="max-w-[1720px] mx-auto px-4 py-8 text-center text-slate-500">
        لم يتم العثور على نشاط تجاري محدد.
      </div>
    );
  }

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const cleanOwnerPhone = (currentBusiness.ownerWhatsApp || currentBusiness.phone || '').replace(/[^\d]/g, '');
  const merchantWhatsAppUrl = `https://wa.me/${cleanOwnerPhone}?text=${encodeURIComponent(
    `مرحباً، أود الاستفسار والطلب من نشاطكم: ${currentBusiness.name}`
  )}`;

  const isPublicReadOnly = currentBusiness.isPublicReadOnly === true;
  const isFrozen = currentBusiness.isFrozen || currentBusiness.overdueDaysCount > 5;
  const isUnverifiedFreeDirectory = !currentBusiness.isVerified || currentBusiness.verificationStatus === 'unverified';
  const isCurrentSlideAd =
    currentSlideIndex === 2 ||
    (currentSlideIndex === 1 && (!currentBusiness.coverImages || currentBusiness.coverImages.length < 2));

  const messagingPrivacy =
    currentBusiness.messagingPrivacy ||
    getDefaultMessagingPrivacyConfig(currentBusiness.governorate, currentBusiness.markaz);
  const isMessagingEnabled = messagingPrivacy.enabled && messagingPrivacy.privacyMode !== 'disabled';

  return (
    <div className="relative pb-12" dir="rtl">
      {/* Urgent Frozen Notice Banner if activity is frozen past 5 days */}
      {isFrozen && (
        <div className="bg-rose-600 text-white p-3.5 sm:p-4 text-center text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 animate-bounce" />
          <span>⚠️ هذا النشاط التجاري مجمد مؤقتاً لعدم سداد المستحقات المالية - يرجى مراجعة إدارة المنصة للتفعيل</span>
        </div>
      )}

      {/* Unverified Free Directory Notice Banner */}
      {isUnverifiedFreeDirectory && !isFrozen && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-3 text-xs font-bold flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              هذا النشاط مدرج حالياً في <strong>الدليل المجاني (غير موثق بعد)</strong> ويقتصر على <strong>الاسم والموقع والرقم</strong> لحين توثيقه وتفعيل الكتالوج الكامل.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsSubscribeModalOpen(true)}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black px-3 py-1.5 rounded-xl text-[11px] cursor-pointer"
          >
            توثيق النشاط
          </button>
        </div>
      )}

      {/* =========================================================================
          1. FULL-WIDTH ROTATING COVER PHOTO SLIDER (مساحة الـ Cover أعلى الصفحة)
         ========================================================================= */}
      <div className="relative w-full h-56 sm:h-72 md:h-84 lg:h-96 bg-slate-900 overflow-hidden group border-b border-slate-200">
        {slides.map((imgUrl, idx) => (
          <div
            key={idx}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === currentSlideIndex ? 'opacity-100 z-10' : 'opacity-0 z-0'
            }`}
          >
            <img
              src={imgUrl || resolveBusinessCover(currentBusiness)}
              alt={`غلاف ${currentBusiness.name} - شريحة ${idx + 1}`}
              className={`w-full h-full object-cover object-center transform transition-transform duration-700 ${
                isFrozen ? 'grayscale contrast-125 opacity-75' : ''
              }`}
              onError={(e) => {
                (e.target as HTMLImageElement).src = resolveBusinessCover({
                  functionalGroupId: currentBusiness.functionalGroupId,
                });
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-black/30" />
          </div>
        ))}

        {/* Platform Advertisement Overlay when Ad slide is active */}
        {isCurrentSlideAd && (
          <div className="absolute inset-x-0 bottom-16 sm:bottom-20 z-20 flex justify-center px-4 pointer-events-none">
            <div className="bg-slate-900/90 backdrop-blur-md border border-amber-400/50 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 pointer-events-auto max-w-lg text-center sm:text-right">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center flex-shrink-0 shadow-md">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-amber-300">إعلان منصة MantiqatiX</div>
                <div className="text-[11px] text-slate-200 truncate">هل تمتلك نشاطاً تجارياً؟ أنشئ كتالوجك الفوري الآن</div>
              </div>
              <button
                type="button"
                onClick={() => setIsSubscribeModalOpen(true)}
                className="bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs px-3 py-2 rounded-xl shadow-md transition-colors whitespace-nowrap cursor-pointer"
              >
                سجل نشاطك
              </button>
            </div>
          </div>
        )}

        {/* Slider Indicators (Dots) */}
        <div className="absolute bottom-4 right-1/2 translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-3 py-1.5 rounded-full border border-white/15">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlideIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === currentSlideIndex ? 'w-6 bg-emerald-400' : 'w-2 bg-white/50 hover:bg-white'
              }`}
              aria-label={`انتقل للشريحة ${idx + 1}`}
            />
          ))}
        </div>

        {/* Top Floating Badge: Verification & Back to Directory */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentView('directory')}
            className="bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-black px-3 py-1.5 rounded-full border border-white/20 backdrop-blur-md flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للدليل</span>
          </button>

          {isFrozen ? (
            <span className="bg-rose-600/95 backdrop-blur-md text-white text-xs font-black px-3 py-1.5 rounded-full border border-rose-400 shadow-md flex items-center gap-1.5">
              <Ban className="w-3.5 h-3.5" />
              <span>نشاط مجمد مؤقتاً</span>
            </span>
          ) : isUnverifiedFreeDirectory ? (
            <span className="bg-amber-500/95 backdrop-blur-md text-slate-950 text-xs font-black px-3 py-1.5 rounded-full border border-amber-300 shadow-md">
              دليل مجاني (غير موثق لحين التوثيق)
            </span>
          ) : (
            <span className="bg-emerald-500/90 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1.5 rounded-full border border-emerald-400/30 shadow-md flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>موثّق رسمياً</span>
            </span>
          )}
        </div>

        {/* Share & Cover Ad Options top left */}
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
          {!isPublicReadOnly && <button
            onClick={() => setIsCoverAdModalOpen(true)}
            className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md backdrop-blur-md flex items-center justify-center transition-all active:scale-95 cursor-pointer font-black text-lg"
            title="خيارات إعلان الغلاف المُموّل"
          >
            ⋯
          </button>}

          <button
            onClick={handleShare}
            className="bg-white/90 hover:bg-white text-slate-800 text-xs font-bold px-3 py-1.5 rounded-full shadow-md backdrop-blur-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">تم النسخ</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-slate-600" />
                <span>مشاركة النشاط</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Cover Ad Modal */}
      {isCoverAdModalOpen && !isPublicReadOnly && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900 font-black text-base">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span>إدارة إعلان الغلاف المُموّل</span>
              </div>
              <button
                onClick={() => setIsCoverAdModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                قم بتفعيل إعلان غلاف ممول للنشاط التجاري <strong className="text-slate-900">{currentBusiness.name}</strong>.
              </p>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">عنوان ووصف الإعلان:</label>
                <input
                  type="text"
                  value={adTitleInput}
                  onChange={(e) => setAdTitleInput(e.target.value)}
                  placeholder="مثال: خصم 35% لفترة محدودة على كافة المنتجات والخدمات"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-hidden"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">تحديد مدة الإعلان (بالأيام):</label>
                <select
                  value={adDurationDays}
                  onChange={(e) => setAdDurationDays(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 cursor-pointer"
                >
                  <option value={7}>7 أيام (أسبوع إعلاني)</option>
                  <option value={15}>15 يوم (نصف شهر)</option>
                  <option value={30}>30 يوم (شهر كامل ممول)</option>
                  <option value={60}>60 يوم (شهرين)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">تحديد المشتري أو التفعيل من الإدارة:</label>
                <select
                  value={adActivationSource}
                  onChange={(e) => setAdActivationSource(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 cursor-pointer"
                >
                  <option value="buyer_wallet">خصم تكلفة الإعلان من محفظة المشتري</option>
                  <option value="admin_free">تفعيل مجاني بالكامل من الإدارة</option>
                </select>
              </div>

              {adSuccessMsg && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-xl font-black text-center">
                  {adSuccessMsg}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsCoverAdModalOpen(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                إغلاق
              </button>
              <button
                onClick={() => {
                  const titleText =
                    adTitleInput.trim() ||
                    `إعلان غلاف ممول لنشاط ${currentBusiness.name} (${currentBusiness.category})`;
                  const adCost = adActivationSource === 'admin_free' ? 0 : adDurationDays * 50;
                  performWalletTransaction({
                    type: adActivationSource === 'admin_free' ? 'admin_free_ad_grant' : 'ad_payment',
                    amount: adCost,
                    description: `تفعيل إعلان غلاف ممول لمدة ${adDurationDays} يوماً: ${titleText}`,
                    isFreeAdminGrant: adActivationSource === 'admin_free',
                  });
                  addAdRequest({
                    type: 'billboard_banner',
                    title: titleText,
                    description: `إعلان غلاف ممول (${
                      adActivationSource === 'admin_free' ? 'تفعيل مجاني من الإدارة' : `تكلفة ${adCost} ج.م`
                    })`,
                    imageUrl: resolveBusinessCover(currentBusiness),
                    durationDays: adDurationDays,
                    budgetOrPrice: adCost,
                    businessId: currentBusiness.id,
                    businessName: currentBusiness.name,
                    contactPhone: currentBusiness.ownerWhatsApp || currentBusiness.phone || '',
                    contactWhatsApp: currentBusiness.ownerWhatsApp || currentBusiness.phone || '',
                    isFreeAdminSponsored: adActivationSource === 'admin_free',
                  });
                  setAdSuccessMsg(`تم بنجاح تسجيل وتفعيل إعلان الغلاف لمدة ${adDurationDays} يوماً!`);
                  setAdTitleInput('');
                  setTimeout(() => {
                    setAdSuccessMsg(null);
                    setIsCoverAdModalOpen(false);
                  }, 1800);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-5 py-2 rounded-xl text-xs shadow-md shadow-emerald-600/25 cursor-pointer"
              >
                تأكيد وإطلاق الإعلان
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          2. BELOW COVER AREA: 2-Column Layout
             - Right Side (flex-1): Business Profile Identity + Organized Clean Action Buttons + Sector Tools + Catalog
             - Left Side (w-80/w-[340px]): Vertical Column of Non-Competing Sponsored Ads (عمود بطول الصفحة بالشمال من تحت مساحة الـ Cover)
         ========================================================================= */}
      <div className="max-w-[1720px] mx-auto px-8 pt-6">
        <div className="flex flex-row gap-6 items-stretch">
          {/* RIGHT COLUMN: Business Identity, Clean Action Grid, Sector Tools, and Catalog */}
          <div className="flex-1 min-w-0 space-y-8">
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-6">
              {/* Top Identity Row: Logo & Core Info */}
              <div className="flex flex-row items-start gap-5 text-right">
                {/* Business Logo */}
                <div className="relative -mt-16 w-32 h-32 rounded-3xl bg-white p-1.5 shadow-xl ring-4 ring-white flex-shrink-0 overflow-hidden z-20 border border-slate-100">
                  <img
                    src={resolveBusinessLogo(currentBusiness)}
                    alt={`شعار ${currentBusiness.name}`}
                    className={`w-full h-full object-cover rounded-2xl bg-slate-100 ${
                      isFrozen ? 'grayscale opacity-80' : ''
                    }`}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = resolveBusinessLogo({
                        functionalGroupId: currentBusiness.functionalGroupId,
                      });
                    }}
                  />
                  <div
                    className={`absolute bottom-2 left-2 text-white rounded-full p-1 shadow-md border-2 border-white ${
                      isFrozen ? 'bg-rose-600' : isUnverifiedFreeDirectory ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  >
                    {isFrozen ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                </div>

                {/* Business Titles & Meta */}
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-start gap-2">
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                      {currentBusiness.name}
                    </h1>
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black px-3 py-0.5 rounded-full">
                      {currentBusiness.category}
                    </span>
                    <span
                      className={`text-[11px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                        isMessagingEnabled
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : 'bg-rose-50 text-rose-800 border border-rose-200'
                      }`}
                    >
                      {isMessagingEnabled ? (
                        <>
                          <Unlock className="w-3 h-3 text-indigo-600" />
                          <span>رسائل الأعضاء: {getMessagingPrivacyModeLabel(messagingPrivacy.privacyMode)}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-rose-600" />
                          <span>رسائل الأعضاء متوقفة (خصوصية)</span>
                        </>
                      )}
                    </span>
                  </div>

                  {!isUnverifiedFreeDirectory && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {currentBusiness.bio}
                    </p>
                  )}

                  {/* Location & Working Hours metadata */}
                  <div className="flex flex-wrap items-center justify-start gap-4 text-xs text-slate-500 pt-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-700">
                      <MapPin className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>
                        {currentBusiness.governorate} - {currentBusiness.markaz}
                        {currentBusiness.address ? ` • ${currentBusiness.address}` : ''}
                      </span>
                    </div>
                    {!isUnverifiedFreeDirectory && (
                      <div className="flex items-center gap-1.5 font-medium">
                        <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <span>{currentBusiness.workingHours || 'يومياً'}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* =========================================================================
                  ORGANIZED ACTION BUTTONS GRID INSIDE BUSINESS
                  (Strictly Button Name ONLY — No raw phone numbers, WhatsApp numbers, or emails shown on button faces!)
                 ========================================================================= */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-700">
                    قنوات التواصل السريع وخدمات النشاط:
                  </span>
                  {!cleanOwnerPhone && !currentBusiness.phone ? (
                    <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-xl">
                      النشاط معتمد فعلياً — رقم الهاتف والواتساب يُضاف من قِبل الإدارة (التواصل متاح عبر رسائل الأعضاء والطلب المباشر)
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-400">
                      اضغط على الزر للتوجيه الفوري
                    </span>
                  )}
                </div>

                <div
                  data-testid="business-organized-actions-grid"
                  className="grid grid-cols-6 gap-3"
                >
                  {/* 1. واتساب (Button Name Only) */}
                  {cleanOwnerPhone && (
                    <a
                      href={merchantWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-2.5 px-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                      title="التواصل المباشر عبر واتساب"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span className="truncate">واتساب</span>
                    </a>
                  )}

                  {/* 2. اتصال هاتفي (Button Name Only) */}
                  {(currentBusiness.phone || currentBusiness.ownerWhatsApp) && (
                    <a
                      href={`tel:${currentBusiness.phone || currentBusiness.ownerWhatsApp}`}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-black text-xs py-2.5 px-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                      title="اتصال هاتفي مباشر بالنشاط"
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span className="truncate">اتصال هاتفي</span>
                    </a>
                  )}

                  {/* 3. رسائل الأعضاء (Opens dedicated Member Messaging & Privacy/Location Page for this Business) */}
                  <button
                    type="button"
                    onClick={() => openMemberMessagingForTarget('business', currentBusiness.id)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs py-2.5 px-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                    title="صفحة استقبال رسائل الأعضاء وإعدادات الخصوصية والموقع"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span className="truncate">رسائل الأعضاء</span>
                  </button>

                  {/* 4. الموقع على خريطة Google التفاعلية */}
                  <button
                    type="button"
                    data-testid="toggle-storefront-google-map-btn"
                    onClick={() => setShowStorefrontMap((prev) => !prev)}
                    className={`font-black text-xs py-2.5 px-3.5 rounded-2xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      showStorefrontMap
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                    }`}
                    title="عرض موقع النشاط ورسم المسار على خريطة Google داخل الصفحة"
                  >
                    <MapPin className={`w-4 h-4 shrink-0 ${showStorefrontMap ? 'text-white' : 'text-emerald-600'}`} />
                    <span className="truncate">خريطة Google</span>
                  </button>

                  {/* 4.b رابط خرائط Google الخارجي */}
                  <a
                    href={
                      currentBusiness.googleMapsUrl ||
                      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        currentBusiness.name +
                          ' ' +
                          currentBusiness.governorate +
                          ' ' +
                          currentBusiness.markaz +
                          ' ' +
                          currentBusiness.address
                      )}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    title="فتح موقع النشاط في تطبيق خرائط جوجل"
                  >
                    <ExternalLink className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">الموقع الجغرافي</span>
                  </a>

                  {/* 5. البريد الإلكتروني (Button Name Only — Never displays raw email address!) */}
                  {!isUnverifiedFreeDirectory && currentBusiness.email && (
                    <a
                      href={`mailto:${currentBusiness.email}`}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                      title="مراسلة النشاط عبر البريد الإلكتروني"
                    >
                      <Mail className="w-4 h-4 text-teal-600 shrink-0" />
                      <span className="truncate">البريد الإلكتروني</span>
                    </a>
                  )}

                  {/* 6. Social Links (Button Name Only) */}
                  {!isUnverifiedFreeDirectory && currentBusiness.socialLinks?.facebook && (
                    <a
                      href={currentBusiness.socialLinks.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="truncate">فيسبوك</span>
                    </a>
                  )}

                  {!isUnverifiedFreeDirectory && currentBusiness.socialLinks?.instagram && (
                    <a
                      href={currentBusiness.socialLinks.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-pink-50 hover:bg-pink-100 text-pink-900 border border-pink-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-pink-600 shrink-0" />
                      <span className="truncate">انستجرام</span>
                    </a>
                  )}

                  {!isUnverifiedFreeDirectory && currentBusiness.socialLinks?.website && (
                    <a
                      href={currentBusiness.socialLinks.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="truncate">الموقع الإلكتروني</span>
                    </a>
                  )}

                  {/* 7. Custom Links (Strictly Clean Label Only — Strip any embedded numbers/emails if present) */}
                  {!isUnverifiedFreeDirectory &&
                    currentBusiness.customLinks &&
                    currentBusiness.customLinks.map((link, idx) => {
                      let icon = <ExternalLink className="w-4 h-4 text-indigo-600 shrink-0" />;
                      let btnStyle =
                        'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200';
                      let href = link.url;
                      if (link.type === 'whatsapp') {
                        icon = <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />;
                        btnStyle =
                          'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200';
                        const cleanNum = link.url.replace(/[^\d]/g, '');
                        href = `https://wa.me/${cleanNum}?text=${encodeURIComponent(
                          `مرحباً، استفسار من نشاط: ${currentBusiness.name}`
                        )}`;
                      } else if (link.type === 'phone') {
                        icon = <Phone className="w-4 h-4 text-blue-600 shrink-0" />;
                        btnStyle =
                          'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200';
                        href = `tel:${link.url}`;
                      }
                      const cleanLabel =
                        link.label.replace(/[:：]?\s*(\+?\d[\d\s-]{6,}|\S+@\S+\.\S+)/g, '').trim() ||
                        (link.type === 'whatsapp'
                          ? 'واتساب إضافي'
                          : link.type === 'phone'
                          ? 'خط اتصال إضافي'
                          : 'رابط خارجي');
                      return (
                        <a
                          key={idx}
                          href={href}
                          target={link.type === 'phone' ? '_self' : '_blank'}
                          rel="noopener noreferrer"
                          className={`${btnStyle} font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer`}
                        >
                          {icon}
                          <span className="truncate">{cleanLabel}</span>
                        </a>
                      );
                    })}

                  {/* Owner-only development tools are hidden for the public read-only projection. */}
                  {!isPublicReadOnly && <button
                    type="button"
                    onClick={() =>
                      openSectorDevelopmentStudio(currentBusiness.functionalGroupId, currentBusiness)
                    }
                    className="bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    title="استعراض المراحل التطويرية الـ 5 وباقات القطاع"
                  >
                    <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="truncate">المراحل الـ 5 والباقات</span>
                  </button>}

                  {/* Public directory storefront uses WhatsApp handoff, not local payment flows. */}
                  {!isPublicReadOnly && <button
                    type="button"
                    onClick={() => openUnifiedBookingModal({ business: currentBusiness })}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-2.5 px-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                    title="حجز موعد أو خدمة والسداد الفوري عبر إنستا باي أو Paymob أو فوري"
                  >
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span className="truncate">حجز ودفع فوري</span>
                  </button>}

                  {/* 9. رمز QR */}
                  <button
                    type="button"
                    onClick={() => setIsQrModalOpen(true)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-black text-xs py-2.5 px-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    title="عرض QR كود النشاط الدائم"
                  >
                    <QrCode className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">رمز QR</span>
                  </button>
                </div>

                {showStorefrontMap && (
                  <BusinessStorefrontMapCard
                    business={currentBusiness}
                    onClose={() => setShowStorefrontMap(false)}
                  />
                )}
              </div>

              {/* Sector tools are not editable from a public directory projection. */}
              {!isPublicReadOnly && (() => {
                const blueprint = getSectorDevelopmentBlueprint(currentBusiness.functionalGroupId);
                const { activeLevel, activeTierSpec } = getUnlockedSectorToolsForBusiness(currentBusiness);

                return (
                  <div className="bg-gradient-to-l from-slate-900 via-emerald-950 to-slate-900 text-white p-5 rounded-3xl border border-emerald-500/30 space-y-4">
                    <div className="flex flex-row items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="bg-amber-400 text-slate-950 text-[11px] font-black px-3 py-0.5 rounded-full">
                            {blueprint.emoji} {activeTierSpec.name}
                          </span>
                          <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                            المستوى المفعّل: {activeLevel} من 3 • المرحلة {businessActiveStages[currentBusiness.id] || 3} من 5
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">
                          خدمات قطاع ({blueprint.shortName}) المتخصصة والـ 5 مراحل التطويرية المفعلة لهذا النشاط:
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openUnifiedBookingModal({ business: currentBusiness })}
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
                        >
                          <Calendar className="w-4 h-4" />
                          <span>احجز وادفع الآن</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openSectorDevelopmentStudio(currentBusiness.functionalGroupId, currentBusiness)
                          }
                          className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
                        >
                          <Zap className="w-4 h-4" />
                          <span>المراحل الـ 5 والترقية</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {blueprint.interactiveTools.map((tool) => {
                        const isUnlocked = activeLevel >= tool.requiredLevel;
                        return (
                          <div
                            key={tool.id}
                            className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                              isUnlocked
                                ? 'bg-white/10 border-emerald-400/40'
                                : 'bg-white/5 border-white/10 opacity-85'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 ${
                                    isUnlocked
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {isUnlocked ? (
                                    <>
                                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                                      <span>مفعّل (المستوى {tool.requiredLevel})</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3 h-3 shrink-0" />
                                      <span>يفتح بالمستوى {tool.requiredLevel}</span>
                                    </>
                                  )}
                                </span>
                                <span className="text-[10px] font-black text-amber-300 text-left line-clamp-1">{tool.kpiImpact}</span>
                              </div>
                              <h4 className="font-black text-xs sm:text-sm text-white mt-2">
                                {tool.title}
                              </h4>
                              <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                                {tool.description}
                              </p>
                            </div>

                            {isUnlocked ? (
                              <a
                                href={generateSectorToolWhatsAppActionUrl(
                                  currentBusiness,
                                  tool,
                                  tool.placeholderHint
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-md"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>{tool.actionLabel}</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  openSectorDevelopmentStudio(currentBusiness.functionalGroupId, currentBusiness)
                                }
                                className="w-full bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 font-black text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Layers className="w-3.5 h-3.5" />
                                <span>تفعيل الخدمة</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Nested Storefront Content (CatalogSection) */}
            {children}
          </div>

          {/* LEFT COLUMN: Full-Height Vertical Column of Non-Competing Sponsored Ads (بالشمال من تحت مساحة الـ Cover) */}
          <NonCompetingSponsoredAdsStrip
            hostBusiness={currentBusiness}
            pageLabel={`صفحة نشاط ${currentBusiness.name}`}
            limit={5}
          />
        </div>
      </div>

      <QRCodeModal
        business={currentBusiness}
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
      />
    </div>
  );
};
