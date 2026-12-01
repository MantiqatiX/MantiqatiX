import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PromotionalSignageItem } from '../../utils/bookingPaymentEngine';
import {
  Megaphone,
  Sparkles,
  Calendar,
  Tag,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  MapPin,
  Layers,
} from 'lucide-react';

interface PromotionalSignageShowcaseProps {
  selectedSectorFilter?: string;
  selectedGovFilter?: string;
  variant?: 'light' | 'dark';
}

export const PromotionalSignageShowcase: React.FC<PromotionalSignageShowcaseProps> = ({
  selectedSectorFilter = 'all',
  selectedGovFilter = 'all',
  variant = 'dark',
}) => {
  const {
    promotionalSignageBanners,
    businesses,
    openUnifiedBookingModal,
    setAdModalType,
    setSelectedBusinessId,
    setCurrentView,
    openSectorDevelopmentStudio,
    trackMetaPixelConversion,
  } = useApp();

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeFormatFilter, setActiveFormatFilter] = useState<'all' | 'mega_highway_sign' | 'flash_promo_strip' | 'billboard_banner'>('all');

  const filteredBanners = React.useMemo(() => {
    return promotionalSignageBanners.filter((b) => {
      if (selectedSectorFilter !== 'all' && b.functionalGroupId !== selectedSectorFilter) return false;
      if (selectedGovFilter !== 'all' && b.governorate !== selectedGovFilter) return false;
      if (activeFormatFilter !== 'all' && b.format !== activeFormatFilter) return false;
      return true;
    });
  }, [promotionalSignageBanners, selectedSectorFilter, selectedGovFilter, activeFormatFilter]);

  const displayBanners =
    filteredBanners.length > 0 ? filteredBanners.slice(0, 4) : promotionalSignageBanners.slice(0, 4);

  const handleCopyCoupon = (banner: PromotionalSignageItem) => {
    if (!banner.couponCode) return;
    navigator.clipboard?.writeText(banner.couponCode);
    setCopiedId(banner.id);
    trackMetaPixelConversion({
      eventName: 'AdClick',
      eventLabelAr: `نسخ كوبون ترويجي (${banner.couponCode}) من يافطة: ${banner.title}`,
      adOrSignageId: banner.id,
      adTitleAr: banner.title,
      businessId: banner.businessId,
      businessName: banner.businessName,
      sectorId: banner.functionalGroupId,
      couponCode: banner.couponCode,
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleBookBannerOffer = (banner: PromotionalSignageItem) => {
    const matchedBiz =
      businesses.find((b) => b.id === banner.businessId) ||
      businesses.find((b) => b.name === banner.businessName) ||
      businesses[0];

    trackMetaPixelConversion({
      eventName: 'InitiateCheckout',
      eventLabelAr: `بدء حجز وسداد من يافطة إعلانية (${banner.title})`,
      adOrSignageId: banner.id,
      adTitleAr: banner.title,
      businessId: banner.businessId,
      businessName: banner.businessName,
      sectorId: banner.functionalGroupId,
      couponCode: banner.couponCode,
      valueEgp: banner.bookingPriceEgp,
    });

    openUnifiedBookingModal({
      business: matchedBiz,
      presetLabel: banner.bookingPresetLabel || banner.title,
      presetPriceEgp: banner.bookingPriceEgp || 350,
      presetStageNumber: banner.stageNumber || 4,
      couponCode: banner.couponCode,
    });
  };

  const isDark = variant === 'dark';

  return (
    <section
      aria-label="اليفطات الإعلانية والترويجية والعروض الممولة"
      className={`rounded-3xl border p-4 sm:p-6 space-y-5 ${
        isDark
          ? 'bg-slate-900/95 border-slate-800 text-white shadow-2xl'
          : 'bg-white border-slate-200 text-slate-900 shadow-md'
      }`}
      dir="rtl"
    >
      {/* Top Bar */}
      <div className="flex flex-row items-center justify-between gap-4 border-b pb-4 border-slate-700/30">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>منظومة اليفطات الإعلانية والترويجية الذكية</span>
            <span aria-hidden="true">·</span>
            <span className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>
              حجز فوري + كوبونات خصم فعالة
            </span>
          </div>
          <h2 className={`text-lg sm:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            اليفطات الترويجية الممولة وعروض المراحل الخمس للأنشطة
          </h2>
        </div>

        {/* Interactive Format Filter & Create Banner CTA */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center p-1 rounded-xl border text-xs font-bold ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveFormatFilter('all')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                activeFormatFilter === 'all'
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              كل اليفطات ({promotionalSignageBanners.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFormatFilter('mega_highway_sign')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                activeFormatFilter === 'mega_highway_sign'
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              بانوراما الطرق
            </button>
            <button
              type="button"
              onClick={() => setActiveFormatFilter('flash_promo_strip')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                activeFormatFilter === 'flash_promo_strip'
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              عروض الكوبونات
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAdModalType('billboard_banner')}
            className="bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>حجز يافطة إعلانية / ترويجية</span>
          </button>
        </div>
      </div>

      {/* Banners Grid */}
      <div className="grid grid-cols-2 gap-5">
        {displayBanners.map((banner) => {
          const isCopied = copiedId === banner.id;
          return (
            <div
              key={banner.id}
              className="rounded-3xl overflow-hidden border border-slate-700/60 bg-slate-950 text-white relative group flex flex-col justify-between min-h-[230px] shadow-xl"
            >
              {/* Background Image */}
              <img
                src={banner.imageUrl}
                alt={banner.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1400&auto=format&fit=crop&q=80';
                }}
                className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/30" />

              {/* Top Row: Clean Metadata + Discount */}
              <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-200 bg-slate-950/75 backdrop-blur-md px-3 py-1 rounded-xl border border-white/15">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{banner.badgeText}</span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1 text-amber-300">
                    <MapPin className="w-3 h-3" />
                    {banner.governorate}
                  </span>
                </div>

                {banner.discountPercent && banner.discountPercent > 0 && (
                  <div className="bg-rose-600 text-white font-black text-xs px-3 py-1 rounded-xl shadow-lg">
                    خصم {banner.discountPercent}%
                  </div>
                )}
              </div>

              {/* Center & Bottom Content */}
              <div className="relative z-10 p-4 pt-2 space-y-3">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white leading-snug">
                    {banner.title}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                    {banner.subtitle}
                  </p>
                </div>

                {/* Action Bar: Coupon Copy + Direct Booking + Open Store / Stage */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/15">
                  <div className="flex items-center gap-2">
                    {banner.couponCode && (
                      <button
                        type="button"
                        onClick={() => handleCopyCoupon(banner)}
                        className="bg-white/10 hover:bg-white/20 border border-amber-400/40 text-amber-300 text-xs font-mono font-black px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
                        title="اضغط لنسخ كود الخصم"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>{banner.couponCode}</span>
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 opacity-80" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openSectorDevelopmentStudio(banner.functionalGroupId)}
                      className="bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-bold px-2.5 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-indigo-400" />
                      <span>المرحلة {banner.stageNumber || 5}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleBookBannerOffer(banner)}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        احجز وادفع الآن
                        {banner.bookingPriceEgp ? ` (${banner.bookingPriceEgp} ج.م)` : ''}
                      </span>
                    </button>

                    {banner.businessId && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBusinessId(banner.businessId!);
                          setCurrentView('public_storefront');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-3 py-2 rounded-xl border border-slate-700 flex items-center gap-1 cursor-pointer"
                        aria-label={`فتح متجر ${banner.businessName}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
