import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Store,
  Megaphone,
  Car,
  ShoppingBag,
  User,
  LayoutDashboard,
  Sparkles,
  Zap,
  Flame,
  X,
  Phone,
  MessageCircle,
  ExternalLink,
  Calendar,
  Coins,
  TrendingUp,
} from 'lucide-react';
import { resolveBusinessLogo, resolveBusinessCover } from '../../utils/rules';

export const MobileAppBottomNav: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    cartItems,
    setIsCartOpen,
    authSession,
    setIsLoginModalOpen,
    setIsUserProfileModalOpen,
    adRequests,
    businesses,
    setSelectedBusinessId,
    setAdModalType,
    openMerchantHubModal,
    openAIAutonomousModal,
    openUnifiedBookingModal,
    openMemberMessagingForTarget,
    rolePermissions,
  } = useApp();

  const [isSponsoredFeedDrawerOpen, setIsSponsoredFeedDrawerOpen] = useState(false);
  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const sponsoredAdsList = businesses.filter((b) => b.isVerified || b.subscriptionTier === 'advanced').slice(0, 8);

  return (
    <>
      {/* Mobile Fixed Bottom Navigation Bar (App Experience) */}
      <div
        data-testid="mobile-app-bottom-nav"
        role="navigation"
        aria-label="التنقل الرئيسي على الهاتف"
        className="mx-mobile-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800 shadow-2xl py-1.5 px-2"
        dir="rtl"
      >
        <div className="grid grid-cols-5 gap-1 text-center items-center">
          {/* Tab 1: Home Directory */}
          <button
            type="button"
            data-testid="mobile-nav-home-btn"
            aria-current={currentView === 'directory' ? 'page' : undefined}
            onClick={() => setCurrentView('directory')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
              currentView === 'directory'
                ? 'bg-emerald-600/20 text-emerald-400 font-black'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Store className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-bold">الرئيسية</span>
          </button>

          {/* Tab 2: Sponsored Ads Feed Trigger */}
          <button
            type="button"
            data-testid="mobile-nav-sponsored-feed-btn"
            aria-haspopup="dialog"
            aria-expanded={isSponsoredFeedDrawerOpen}
            onClick={() => setIsSponsoredFeedDrawerOpen(true)}
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-amber-400 hover:text-amber-300 transition-all cursor-pointer relative"
          >
            <div className="relative">
              <Megaphone className="w-5 h-5 mb-0.5 text-amber-400 animate-bounce" />
              <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            </div>
            <span className="text-[10px] font-black text-amber-300">عروض ممولة</span>
          </button>

          {/* Tab 3: MantyGo Bidding */}
          <button
            type="button"
            data-testid="mobile-nav-mantygo-btn"
            aria-current={currentView === 'mantygo_bidding' ? 'page' : undefined}
            onClick={() => setCurrentView('mantygo_bidding')}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
              currentView === 'mantygo_bidding'
                ? 'bg-emerald-600/20 text-emerald-400 font-black'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Car className="w-5 h-5 mb-0.5 text-emerald-400" />
            <span className="text-[10px] font-bold">MantyGo</span>
          </button>

          {/* Tab 4: Cart */}
          <button
            type="button"
            data-testid="mobile-nav-cart-btn"
            aria-label={`فتح السلة - عدد العناصر: ${totalCartCount}`}
            onClick={() => setIsCartOpen(true)}
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-slate-400 hover:text-slate-200 transition-all cursor-pointer relative"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5 mb-0.5 text-indigo-400" />
              {totalCartCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-amber-400 text-slate-950 font-black text-[9px] w-4 h-4 rounded-full flex items-center justify-center border border-slate-950">
                  {totalCartCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold">السلة</span>
          </button>

          {/* Tab 5: Account / Dashboard */}
          <button
            type="button"
            data-testid="mobile-nav-account-btn"
            aria-current={currentView === 'merchant_admin' || currentView === 'super_admin' ? 'page' : undefined}
            onClick={() => {
              if (authSession.role === 'guest') {
                setIsLoginModalOpen(true);
              } else if (authSession.role === 'customer') {
                setIsUserProfileModalOpen(true);
              } else if (authSession.role === 'admin' || authSession.role === 'super_admin') {
                setCurrentView('super_admin');
              } else {
                setCurrentView('merchant_admin');
              }
            }}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
              currentView === 'merchant_admin' || currentView === 'super_admin'
                ? 'bg-purple-600/20 text-purple-400 font-black'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {authSession.role === 'guest' ? (
              <>
                <User className="w-5 h-5 mb-0.5" />
                <span className="text-[10px] font-bold">دخول</span>
              </>
            ) : authSession.role === 'customer' ? (
              <>
                <User className="w-5 h-5 mb-0.5 text-blue-400" />
                <span className="text-[10px] font-bold text-blue-300">حسابي</span>
              </>
            ) : (
              <>
                <LayoutDashboard className="w-5 h-5 mb-0.5 text-purple-400" />
                <span className="text-[10px] font-bold">{rolePermissions.isMerchant ? 'نشاطي' : 'اللوحة'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Sponsored Ads Feed Bottom Drawer Modal */}
      {isSponsoredFeedDrawerOpen && (
        <div role="dialog" aria-modal="true" aria-label="مركز العروض الممولة" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex flex-col justify-end p-0 animate-in fade-in duration-200" dir="rtl">
          <div className="bg-slate-900 border-t-2 border-amber-400 rounded-t-3xl max-h-[85vh] overflow-y-auto p-4 sm:p-6 text-white space-y-4 shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-white">مركز العروض الممولة الحية (Sponsored Feed)</h3>
                  <p className="text-[10px] text-amber-300 font-bold">أحدث التخفيضات والإعلانات الممولة بالمنطقة</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSponsoredFeedDrawerOpen(false)}
                aria-label="إغلاق مركز العروض الممولة"
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action to Request Sponsored Ad (for Merchants/Admins) */}
            {rolePermissions.canViewMerchantTools && (
              <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 p-3.5 rounded-2xl flex items-center justify-between gap-3 shadow-md">
                <div className="space-y-0.5">
                  <div className="font-black text-xs">هل ترغب في ترويج نشاطك أو عروضك هنا؟</div>
                  <div className="text-[10px] font-bold opacity-90">احجز مساحة إعلانية ممولة سريعة تظهر لكافة الزوار</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsSponsoredFeedDrawerOpen(false);
                    setAdModalType('sponsored_ad');
                  }}
                  className="bg-slate-950 text-white font-black text-xs py-2 px-3 rounded-xl cursor-pointer shrink-0 shadow-sm"
                >
                  طلب إعلان 📢
                </button>
              </div>
            )}

            {/* Quick Operations Strip for Mobile Users */}
            <div className={`grid ${rolePermissions.canViewMerchantTools ? 'grid-cols-3' : 'grid-cols-1'} gap-2`}>
              <button
                type="button"
                data-testid="mobile-drawer-booking-btn"
                onClick={() => {
                  setIsSponsoredFeedDrawerOpen(false);
                  openUnifiedBookingModal({
                    presetLabel: 'حجز عام / استشارة فورية',
                    presetPriceEgp: 150,
                  });
                }}
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-center cursor-pointer transition-colors"
              >
                <Calendar className="w-4 h-4 mx-auto mb-1 text-emerald-400" />
                <span className="text-[10px] font-black text-slate-200 block">حجز ودفع أونلاين</span>
              </button>
            </div>

            {/* Sponsored Feed List Cards */}
            <div className="space-y-3">
              {sponsoredAdsList.map((adBiz) => (
                <div
                  key={adBiz.id}
                  className="p-3.5 rounded-2xl bg-slate-800/90 border border-slate-700 space-y-3 shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveBusinessLogo(adBiz)}
                      alt={adBiz.name}
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-amber-400 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="font-black text-xs text-white truncate">{adBiz.name}</h4>
                        <span className="bg-amber-400 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full shrink-0">
                          ممول ⭐
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300 font-bold truncate mt-0.5">
                        {adBiz.category} • {adBiz.governorate}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-200 font-bold line-clamp-2 leading-relaxed">
                    {adBiz.bio || 'خصم وحلول مميزة مقدمة من النشاط المعتمد عبر منصة MantiqatiX.'}
                  </p>

                  <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-700/80">
                    {adBiz.ownerWhatsApp ? (
                      <a
                        href={`https://wa.me/20${adBiz.ownerWhatsApp.replace(/^0+/, '')}?text=${encodeURIComponent(`مرحباً ${adBiz.name}، تواصلت معكم من خلال الإعلان الممول بالتطبيق`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>واتساب</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          openMemberMessagingForTarget('business', adBiz.id);
                          setIsSponsoredFeedDrawerOpen(false);
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>مراسلة بالمنصة</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBusinessId(adBiz.id);
                        setCurrentView('public_storefront');
                        setIsSponsoredFeedDrawerOpen(false);
                      }}
                      className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>المتجر</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
