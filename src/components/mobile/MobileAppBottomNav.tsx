import React, { useEffect, useRef, useState } from 'react';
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
import { resolveBusinessLogo } from '../../utils/rules';

const normalizeEgyptianWhatsAppNumber = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return digits;
};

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
  const sponsoredFeedDialogRef = useRef<HTMLDivElement>(null);
  const sponsoredFeedCloseButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isSponsoredFeedDrawerOpen) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    sponsoredFeedCloseButtonRef.current?.focus();

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsSponsoredFeedDrawerOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = sponsoredFeedDialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      window.removeEventListener('keydown', handleDialogKeyDown);
      previouslyFocused?.focus();
    };
  }, [isSponsoredFeedDrawerOpen]);
  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  // Only approved sponsored-ad requests belong in the sponsored feed.
  // Verification or subscription tier alone does not mean a business has paid for an ad.
  const sponsoredAdsList = adRequests
    .filter((request) => request.type === 'sponsored_ad' && request.status === 'approved')
    .slice(0, 8)
    .map((request) => ({
      request,
      business: businesses.find((business) => business.id === request.businessId) ?? null,
    }));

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
            aria-label={`مركز الإعلانات الممولة - ${sponsoredAdsList.length} إعلان معتمد`}
            aria-expanded={isSponsoredFeedDrawerOpen}
            onClick={() => setIsSponsoredFeedDrawerOpen(true)}
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-amber-400 hover:text-amber-300 transition-all cursor-pointer relative"
          >
            <div className="relative">
              <Megaphone className="w-5 h-5 mb-0.5 text-amber-400" />
              {sponsoredAdsList.length > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-4 h-4 rounded-full bg-rose-500 px-1 text-[9px] font-black text-white flex items-center justify-center border border-slate-950">
                  {sponsoredAdsList.length}
                </span>
              )}
            </div>
            <span className="text-[10px] font-black text-amber-300">إعلانات ممولة</span>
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
        <div
          role="presentation"
          onClick={() => setIsSponsoredFeedDrawerOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex flex-col justify-end p-0 animate-in fade-in duration-200"
          dir="rtl"
        >
          <div
            id="mobile-sponsored-feed-dialog"
            ref={sponsoredFeedDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-sponsored-feed-title"
            onClick={(event) => event.stopPropagation()}
            className="bg-slate-900 border-t-2 border-amber-400 rounded-t-3xl max-h-[85vh] overflow-y-auto p-4 sm:p-6 text-white space-y-4 shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="mobile-sponsored-feed-title" className="font-black text-sm text-white">مركز الإعلانات الممولة المعتمدة</h3>
                  <p className="text-[10px] text-amber-300 font-bold">{sponsoredAdsList.length} حملة إعلانية معتمدة حالياً</p>
                </div>
              </div>
              <button
                ref={sponsoredFeedCloseButtonRef}
                type="button"
                onClick={() => setIsSponsoredFeedDrawerOpen(false)}
                aria-label="إغلاق مركز الإعلانات الممولة"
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

            {/* Sponsored Feed: approved campaigns only */}
            <div className="space-y-3">
              {sponsoredAdsList.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-800/60 px-4 py-8 text-center">
                  <Megaphone className="mx-auto mb-2 h-7 w-7 text-slate-500" aria-hidden="true" />
                  <p className="text-xs font-black text-slate-200">لا توجد إعلانات ممولة معتمدة حالياً</p>
                  <p className="mt-1 text-[10px] leading-5 text-slate-400">ستظهر هنا الحملات التي اعتمدتها إدارة المنصة فقط.</p>
                </div>
              ) : (
                sponsoredAdsList.map(({ request, business }) => {
                  const advertiserName = business?.name || request.businessName;
                  const advertiserPhone = request.contactWhatsApp || business?.ownerWhatsApp || '';
                  const advertiserDescription = request.description?.trim();
                  const advertiserImage = request.imageUrl || (business ? resolveBusinessLogo(business) : undefined);

                  return (
                    <article
                      key={request.id}
                      className="space-y-3 rounded-2xl border border-slate-700 bg-slate-800/90 p-3.5 shadow-md"
                    >
                      <div className="flex items-center gap-3">
                        {advertiserImage ? (
                          <img
                            loading="lazy"
                            decoding="async"
                            src={advertiserImage}
                            alt={request.title || advertiserName}
                            className="h-12 w-12 shrink-0 rounded-2xl border-2 border-amber-400 bg-white object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-slate-900 text-amber-300">
                            <Megaphone className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="truncate text-xs font-black text-white">{advertiserName}</h4>
                            <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black text-slate-950">إعلان معتمد</span>
                          </div>
                          <p className="mt-0.5 truncate text-[10px] font-bold text-slate-300">
                            {business ? `${business.category} • ${business.governorate}` : 'حملة إعلانية معتمدة'}
                          </p>
                        </div>
                      </div>

                      <div>
                        <h4 className="text-[11px] font-black text-amber-200">{request.title}</h4>
                        {advertiserDescription && (
                          <p className="mt-1 line-clamp-3 text-[11px] font-bold leading-relaxed text-slate-200">
                            {advertiserDescription}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 border-t border-slate-700/80 pt-1">
                        {advertiserPhone ? (
                          <a
                            href={`https://wa.me/${normalizeEgyptianWhatsAppNumber(advertiserPhone)}?text=${encodeURIComponent(`مرحباً ${advertiserName}، تواصلت معكم من خلال إعلانكم على MantiqatiX`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2 py-1.5 text-[10px] font-black text-white hover:bg-emerald-500"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>واتساب المعلن</span>
                          </a>
                        ) : business ? (
                          <button
                            type="button"
                            onClick={() => {
                              openMemberMessagingForTarget('business', business.id);
                              setIsSponsoredFeedDrawerOpen(false);
                            }}
                            className="flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-2 py-1.5 text-[10px] font-black text-white hover:bg-indigo-500"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>مراسلة النشاط</span>
                          </button>
                        ) : (
                          <span className="flex items-center justify-center rounded-xl border border-slate-700 px-2 py-1.5 text-center text-[9px] font-bold text-slate-400">لا يوجد تواصل متاح</span>
                        )}
                        {business ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBusinessId(business.id);
                              setCurrentView('public_storefront');
                              setIsSponsoredFeedDrawerOpen(false);
                            }}
                            className="flex items-center justify-center gap-1 rounded-xl bg-amber-400 px-2 py-1.5 text-[10px] font-black text-slate-950 hover:bg-amber-300"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>فتح النشاط</span>
                          </button>
                        ) : (
                          <span className="flex items-center justify-center rounded-xl border border-slate-700 px-2 py-1.5 text-center text-[9px] font-bold text-slate-400">إعلان مستقل</span>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
