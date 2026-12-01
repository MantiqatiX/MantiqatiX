import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, Product } from '../../types';
import {
  Sparkles,
  MessageCircle,
  Phone,
  Store,
  X,
  ChevronRight,
  ChevronLeft,
  Megaphone,
  CheckCircle2,
  ExternalLink,
  Flame,
  Tag,
  Zap,
} from 'lucide-react';
import { resolveBusinessLogo, resolveBusinessCover, resolveProductImage } from '../../utils/rules';

export const MobileSponsoredStoriesBar: React.FC = () => {
  const { businesses, products, setSelectedBusinessId, setCurrentView, setIsCartOpen, addToCart, openMemberMessagingForTarget } = useApp();

  // Curate top sponsored businesses & product offers for Stories
  const sponsoredBusinesses = businesses.filter((b) => b.isVerified || b.subscriptionTier === 'advanced').slice(0, 10);
  
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [storyProgress, setStoryProgress] = useState<number>(0);

  const activeBiz = activeStoryIndex !== null ? sponsoredBusinesses[activeStoryIndex] : null;
  const activeProducts = activeBiz
    ? products.filter((p) => p.businessId === activeBiz.id).slice(0, 3)
    : [];

  // Auto-progress bar when story modal is open
  useEffect(() => {
    if (activeStoryIndex === null) {
      setStoryProgress(0);
      return;
    }

    const interval = setInterval(() => {
      setStoryProgress((prev) => {
        if (prev >= 100) {
          if (activeStoryIndex < sponsoredBusinesses.length - 1) {
            setActiveStoryIndex((idx) => (idx !== null ? idx + 1 : null));
            return 0;
          } else {
            setActiveStoryIndex(null);
            return 0;
          }
        }
        return prev + 2;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [activeStoryIndex, sponsoredBusinesses.length]);

  return (
    <div className="w-full bg-slate-900 text-white border-b border-slate-800 shadow-md py-3 px-3 sm:px-4" dir="rtl">
      {/* Header Label */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
          <span className="text-xs font-black text-amber-300 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>قصص العروض والعلامات الممولة (Stories)</span>
          </span>
        </div>
        <span className="text-[10px] text-slate-400 font-bold bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">
          تفاعل مباشر 🔥
        </span>
      </div>

      {/* Horizontal Story Carousels (Instagram/Snapchat Style) */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1 pt-1 px-1">
        {sponsoredBusinesses.map((biz, idx) => {
          const logo = resolveBusinessLogo(biz);
          return (
            <button
              key={biz.id}
              type="button"
              data-testid={`mobile-story-circle-${idx}`}
              onClick={() => {
                setActiveStoryIndex(idx);
                setStoryProgress(0);
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer text-center"
            >
              <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-indigo-500 shadow-md group-hover:scale-105 transition-transform">
                <img
                  src={logo}
                  alt={biz.name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-slate-900 bg-white"
                />
                <span className="absolute -bottom-1 -right-1 bg-amber-400 text-slate-950 font-black text-[9px] px-1 rounded-full border border-slate-900 shadow-xs">
                  ممول
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-200 truncate max-w-[68px] leading-tight">
                {biz.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Full-Screen Story Viewer Modal */}
      {activeBiz && activeStoryIndex !== null && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 text-right animate-in fade-in duration-200">
          {/* Progress Bar Top */}
          <div className="space-y-3">
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden flex gap-1">
              {sponsoredBusinesses.map((_, i) => (
                <div
                  key={i}
                  className="flex-1 bg-slate-700 h-full rounded-full overflow-hidden"
                >
                  <div
                    className="bg-gradient-to-r from-amber-400 to-rose-500 h-full transition-all duration-100"
                    style={{
                      width:
                        i < activeStoryIndex
                          ? '100%'
                          : i === activeStoryIndex
                          ? `${storyProgress}%`
                          : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Story Top Nav bar */}
            <div className="flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <img
                  src={resolveBusinessLogo(activeBiz)}
                  alt={activeBiz.name}
                  className="w-10 h-10 rounded-full object-cover border-2 border-amber-400 bg-white"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-black text-sm text-white">{activeBiz.name}</h4>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <p className="text-[10px] text-amber-300 font-bold">
                    إعلان ممول محمي • {activeBiz.governorate} ({activeBiz.category})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveStoryIndex(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Main Story Content Slide */}
          <div className="my-auto space-y-4 max-w-md mx-auto w-full">
            <div className="relative rounded-3xl overflow-hidden border-2 border-amber-400/40 shadow-2xl bg-slate-900">
              <img
                src={resolveBusinessCover(activeBiz)}
                alt={activeBiz.name}
                className="w-full h-64 sm:h-72 object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent p-5 flex flex-col justify-end gap-2 text-white">
                <span className="self-start bg-amber-400 text-slate-950 font-black text-[11px] px-3 py-1 rounded-full shadow-md flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  <span>عرض ممول حصري في {activeBiz.governorate}</span>
                </span>
                <h3 className="font-black text-lg text-white leading-tight">{activeBiz.name}</h3>
                <p className="text-xs text-slate-200 font-bold line-clamp-2">{activeBiz.bio}</p>
                <div className="text-[11px] text-emerald-300 font-mono">
                  📍 {activeBiz.address || activeBiz.governorate} • ⏱️ {activeBiz.workingHours || 'خدمة عملاء ممتازة'}
                </div>
              </div>
            </div>

            {/* Featured Product Offers from Active Story */}
            {activeProducts.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-black text-amber-300 flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5" />
                  <span>أبرز المنتجات والعروض المتاحة في القصة:</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {activeProducts.map((prod: Product) => (
                    <div
                      key={prod.id}
                      className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex items-center gap-2 text-white"
                    >
                      <img
                        src={resolveProductImage(prod, activeBiz.functionalGroupId)}
                        alt={prod.name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0 bg-white"
                      />
                      <div className="min-w-0 flex-1">
                        <h5 className="font-black text-[11px] text-white truncate">{prod.name}</h5>
                        <div className="text-xs font-black text-emerald-400 font-mono">{prod.price} ج.م</div>
                        <button
                          type="button"
                          onClick={() => addToCart(prod)}
                          className="mt-1 w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] py-1 rounded-lg cursor-pointer"
                        >
                          + إضافة للسلة
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Story Bottom Navigation Controls & Action Buttons */}
          <div className="space-y-3 max-w-md mx-auto w-full">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(activeBiz.phone || activeBiz.ownerWhatsApp) && (
                <a
                  href={`tel:${activeBiz.phone || activeBiz.ownerWhatsApp}`}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-2.5 px-3 rounded-2xl flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Phone className="w-4 h-4" />
                  <span>اتصال هاتف</span>
                </a>
              )}
              {activeBiz.ownerWhatsApp ? (
                <a
                  href={`https://wa.me/20${activeBiz.ownerWhatsApp.replace(/^0+/, '')}?text=${encodeURIComponent(`مرحباً ${activeBiz.name}، تواصلت معكم عبر العرض الممول بموقع MantiqatiX`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-2.5 px-3 rounded-2xl flex items-center justify-center gap-1.5 shadow-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>واتساب حي</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    openMemberMessagingForTarget('business', activeBiz.id);
                    setActiveStoryIndex(null);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs py-2.5 px-3 rounded-2xl flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>مراسلة بالمنصة</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedBusinessId(activeBiz.id);
                  setCurrentView('public_storefront');
                  setActiveStoryIndex(null);
                }}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs py-2.5 px-3 rounded-2xl flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <Store className="w-4 h-4" />
                <span>فتح المتجر</span>
              </button>
            </div>

            {/* Next/Prev Navigation */}
            <div className="flex items-center justify-between text-xs text-slate-400">
              <button
                type="button"
                onClick={() => {
                  if (activeStoryIndex > 0) {
                    setActiveStoryIndex(activeStoryIndex - 1);
                    setStoryProgress(0);
                  }
                }}
                disabled={activeStoryIndex === 0}
                className="flex items-center gap-1 cursor-pointer disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
                <span>القصة السابقة</span>
              </button>

              <span className="font-mono font-bold text-slate-300">
                {activeStoryIndex + 1} / {sponsoredBusinesses.length}
              </span>

              <button
                type="button"
                onClick={() => {
                  if (activeStoryIndex < sponsoredBusinesses.length - 1) {
                    setActiveStoryIndex(activeStoryIndex + 1);
                    setStoryProgress(0);
                  }
                }}
                disabled={activeStoryIndex === sponsoredBusinesses.length - 1}
                className="flex items-center gap-1 cursor-pointer disabled:opacity-30"
              >
                <span>القصة التالية</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
