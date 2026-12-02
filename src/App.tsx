import React, { useState, useEffect } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AppProvider, useApp } from './context/AppContext';
import { computeLaptopLayoutLock, DESKTOP_REFERENCE_WIDTH } from './utils/desktopLayoutLock';
import { generateAiSmartSvgDataUri } from './utils/aiImageCompletionEngine';
import { Navbar } from './components/Navbar';
import { BusinessProfileHeader } from './components/storefront/BusinessProfileHeader';
import { CatalogSection } from './components/storefront/CatalogSection';
import { UnifiedEnterpriseDashboard } from './components/admin/UnifiedEnterpriseDashboard';
import { DirectoryView } from './components/DirectoryView';
import { SiteMapView } from './components/SiteMapView';
import { ContactUsView } from './components/ContactUsView';
import { MemberMessagesView } from './components/MemberMessagesView';
import { MantyGoBiddingView } from './components/MantyGoBiddingView';
import { CartDrawer } from './components/cart/CartDrawer';
import { LoginModal } from './components/auth/LoginModal';
import { UserProfileModal } from './components/auth/UserProfileModal';
import { SubscribeBusinessModal } from './components/common/SubscribeBusinessModal';
import { AdRequestModal } from './components/common/AdRequestModal';
import { WalletModal } from './components/common/WalletModal';
import { SmartMarketingModal } from './components/common/SmartMarketingModal';
import { SectorDevelopmentModal } from './components/common/SectorDevelopmentModal';
import { UnifiedBookingPaymentModal } from './components/common/UnifiedBookingPaymentModal';
import { AIAutonomousOperationsModal } from './components/common/AIAutonomousOperationsModal';
import { MerchantIndispensableHubModal } from './components/merchant/MerchantIndispensableHubModal';
import { MerchantToastContainer } from './components/common/MerchantToastContainer';
import { InstallAppButton } from './components/common/InstallAppButton';
import { DedicatedSearchExploreView } from './components/search/DedicatedSearchExploreView';
import { MobileSponsoredStoriesBar } from './components/mobile/MobileSponsoredStoriesBar';
import { ProductionPhasesControlPanel } from './components/common/ProductionPhasesControlPanel';
import { LiveOperationsAndOrdersModal } from './components/common/LiveOperationsAndOrdersModal';
import {
  MessageCircle,
  Store,
  ShieldCheck,
  LogOut,
  Mail,
  Users,
  Map,
  PhoneCall,
  Wallet,
  Sparkles,
  X,
} from 'lucide-react';

const IS_PUBLIC_GITHUB_PAGES_BUILD = import.meta.env.BASE_URL === '/mantiqatiX/';

const PublicPagesLaunchGate: React.FC = () => (
  <main
    lang="ar"
    dir="rtl"
    className="min-h-screen flex items-center justify-center bg-slate-950 px-5 py-12 text-white"
  >
    <section className="w-full max-w-2xl rounded-3xl border border-white/10 bg-white/[0.04] p-7 text-center shadow-2xl sm:p-12">
      <p className="mb-4 text-xs font-bold tracking-[0.18em] text-emerald-300">
        MANTIQATIX · الدليل العام
      </p>
      <h1 className="mb-5 text-3xl font-black leading-tight sm:text-4xl">
        الدليل العام قيد التجهيز
      </h1>
      <p className="mx-auto max-w-xl text-sm leading-8 text-slate-300 sm:text-base">
        نعمل على ربط الموقع ببيانات الأنشطة والكتالوجات المصرح بنشرها بعد التحقق من مصدرها وموافقة أصحابها.
      </p>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-8 text-slate-400">
        لن نعرض بيانات تجريبية أو أسعاراً أو وسائل تواصل غير معتمدة على الموقع العام.
      </p>
      <div className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-500">
        نسخة المعاينة والتطوير منفصلة عن الموقع العام.
      </div>
    </section>
  </main>
);

const MainContent: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    adminSettings,
    currentBusiness,
    businesses,
    subscribers,
    requestCatalogViaAdminWhatsApp,
    isUserProfileModalOpen,
    setIsUserProfileModalOpen,
    authSession,
    loginAsCustomer,
    loginAsSubscriber,
    loginAsAdmin,
    logout,
    rolePermissions,
    unreadMessagesCount,
    setAdminActiveTabOverride,
    setIsWalletModalOpen,
    setSmartMarketingTargetBiz,
    openMemberMessagingForTarget,
    isMerchantHubModalOpen,
    closeMerchantHubModal,
    merchantHubInitialTab,
    openMerchantHubModal,
    setSelectedBusinessId,
    completeMissingImagesWithAi,
    liveOrders,
    setIsLiveOperationsModalOpen,
  } = useApp();

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : DESKTOP_REFERENCE_WIDTH
  );
  const [isLiveBackendModalOpen, setIsLiveBackendModalOpen] = useState<boolean>(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    const handleGmpQuotaExceeded = () => {
      setGmpQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleGmpQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleGmpQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
    };
    const handleOpenBackendModal = () => {
      setIsLiveBackendModalOpen(true);
    };
    const handleGlobalImageError = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === 'IMG') {
        const img = target as HTMLImageElement;
        if (img.dataset.aiFallbackApplied === 'true') return;
        img.dataset.aiFallbackApplied = 'true';
        img.src = generateAiSmartSvgDataUri({
          title: img.alt || 'منطقتي X — MantiqatiX',
          subtitle: 'صورة مستكملة تلقائياً بالذكاء الاصطناعي ✨',
          kind: 'product',
        });
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('open-live-backend-modal', handleOpenBackendModal);
    document.addEventListener('error', handleGlobalImageError, true);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('open-live-backend-modal', handleOpenBackendModal);
      document.removeEventListener('error', handleGlobalImageError, true);
    };
  }, []);

  const laptopLock = computeLaptopLayoutLock(viewportWidth);
  const isDashboardView = currentView === 'merchant_admin' || currentView === 'super_admin';
  const { isAdmin, isMerchant, isCustomer, canViewMerchantTools } = rolePermissions;

  return (
    <div
      id="mantiqatix-laptop-layout-root"
      data-testid="mantiqatix-laptop-layout-root"
      data-laptop-lock-active={laptopLock.isScaledMobileOrTablet ? 'true' : 'false'}
      data-laptop-reference-width={laptopLock.referenceWidthPx}
      style={laptopLock.containerStyle}
      className="min-h-screen flex flex-col bg-slate-50/70 text-slate-800"
    >
      {/* Google Maps Platform Demo Quota Notice (Persistent across child unmounts) */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Public Navbar shown ONLY on public views */}
      {!isDashboardView && <Navbar />}

      {/* Independent Management Header shown ONLY when inside Super Admin or Merchant Admin dashboard */}
      {isDashboardView && (
        <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-md" dir="rtl">
          {/* Quick Official Role Switcher Bar inside Dashboard */}
          <div className="bg-slate-950/90 border-b border-slate-800 px-4 py-1.5 text-xs">
            <div className="max-w-[1720px] mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black text-emerald-400">
                  بوابة الأدوار والحسابات الفعلية بضغطة واحدة:
                </span>
                <button
                  type="button"
                  onClick={() => loginAsCustomer('karim_customer', 'customer123')}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-black cursor-pointer border ${
                    isCustomer
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-slate-800 text-sky-300 border-sky-500/30 hover:bg-slate-700'
                  }`}
                >
                  👤 العميل كعميل
                </button>
                <button
                  type="button"
                  onClick={() => loginAsSubscriber('ahmed_horizon', 'horizon123')}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-black cursor-pointer border ${
                    isMerchant
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-800 text-emerald-300 border-emerald-500/30 hover:bg-slate-700'
                  }`}
                >
                  🏪 النشاط كنشاط (يظهر نشاطه فقط) {isMerchant ? '✓' : ''}
                </button>
                {isMerchant && (
                  <select
                    aria-label="تبديل حساب النشاط الفعلي المعتمد"
                    value={
                      subscribers.find((s) => s.id === authSession.subscriberId)?.username ||
                      'ahmed_horizon'
                    }
                    onChange={(e) => {
                      const sub = subscribers.find((s) => s.username === e.target.value);
                      if (sub && sub.username && sub.password) {
                        loginAsSubscriber(sub.username, sub.password);
                      }
                    }}
                    className="bg-emerald-950 text-emerald-200 border border-emerald-500/40 rounded-md px-2 py-0.5 text-[10px] font-black cursor-pointer"
                  >
                    {subscribers.map((sub) => {
                      const biz = businesses.find((b) => b.id === sub.businessId);
                      return (
                        <option key={sub.id} value={sub.username}>
                          حساب: {biz?.name || sub.fullName} (نشاطه فقط)
                        </option>
                      );
                    })}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => loginAsAdmin('admin')}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-black cursor-pointer border ${
                    isAdmin
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-800 text-amber-300 border-amber-500/30 hover:bg-slate-700'
                  }`}
                >
                  👑 الأدمن كأدمن {isAdmin ? '✓' : ''}
                </button>
                <button
                  type="button"
                  data-testid="dashboard-open-live-backend-center-btn"
                  onClick={() => setIsLiveBackendModalOpen(true)}
                  className="px-2.5 py-0.5 rounded-md text-[11px] font-black cursor-pointer bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/50"
                >
                  🗄️ الخادم الخلفي الحي (22 جدولاً)
                </button>
                <button
                  type="button"
                  data-testid="dashboard-ai-complete-missing-images-btn"
                  onClick={() => {
                    void completeMissingImagesWithAi();
                  }}
                  className="px-2.5 py-0.5 rounded-md text-[11px] font-black cursor-pointer bg-gradient-to-r from-fuchsia-600 to-amber-500 hover:from-fuchsia-500 hover:to-amber-400 text-white border border-amber-300/50"
                >
                  🎨 استكمال الصور بالذكاء الاصطناعي ✨
                </button>
                <button
                  type="button"
                  data-testid="dashboard-open-live-operations-orders-btn"
                  onClick={() => setIsLiveOperationsModalOpen(true)}
                  className="px-2.5 py-0.5 rounded-md text-[11px] font-black cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/50"
                >
                  📦 الطلبات والفواتير وجاهزية العمل ({liveOrders.length})
                </button>
              </div>

              {isMerchant && currentBusiness && (
                <div className="text-[11px] font-black text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2.5 py-0.5 rounded-lg">
                  🔒 عزل النشاط مفعّل: أنت تدير ({currentBusiness.name}) فقط ولا يظهر لك أي نشاط آخر
                </div>
              )}
            </div>
          </div>

          <div className="max-w-[1720px] mx-auto px-8 py-3 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
                alt="شعار منصة MantiqatiX"
                className="w-11 h-11 object-contain drop-shadow-md shrink-0"
              />
              {isMerchant && currentBusiness?.logoUrl && (
                <img
                  src={currentBusiness.logoUrl}
                  alt={currentBusiness.name}
                  className="w-10 h-10 rounded-xl object-cover border-2 border-emerald-400 shadow-md shrink-0"
                />
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-black text-base text-white tracking-tight">
                    {isAdmin
                      ? 'لوحة تحكم الإدارة العليا (Super Admin & Enterprise Workspace)'
                      : `لوحة تحكم نشاطي الحصري: ${currentBusiness?.name || 'صاحب النشاط'}`}
                  </h1>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
                      isAdmin
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    {isAdmin ? 'صلاحية الأدمن الشاملة (كل الأنشطة)' : 'يظهر نشاطك فقط (معزول 100%)'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {isAdmin
                    ? 'إدارة كاملة للأنشطة والمديولات والصلاحيات والمشتركين والإعلانات والرسائل'
                    : `المالك: ${authSession.subscriberName || ''} • القطاع: ${currentBusiness?.category || ''} • المحافظة: ${currentBusiness?.governorate || ''}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {isAdmin && (
                <>
                  {/* عداد الزوار المباشر للإدارة */}
                  <div className="bg-slate-800/90 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    <span>زوار الموقع: {(adminSettings.siteVisitorsCount || 14850).toLocaleString('ar-EG')}</span>
                  </div>

                  {/* رمز عدد الرسائل غير المقروءة للإدارة */}
                  <button
                    type="button"
                    onClick={() => setAdminActiveTabOverride('admin_inbox')}
                    className="relative bg-slate-800 hover:bg-slate-700 text-white font-black text-xs px-3 py-2 rounded-xl border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                    title="صندوق رسائل الإدارة"
                  >
                    <Mail className="w-4 h-4 text-amber-400" />
                    <span>الرسائل</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        unreadMessagesCount > 0
                          ? 'bg-rose-600 text-white animate-pulse'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {unreadMessagesCount}
                    </span>
                  </button>
                </>
              )}

              {isMerchant && currentBusiness && (
                <>
                  <button
                    type="button"
                    onClick={() => openMerchantHubModal('daily_ledger')}
                    className="bg-teal-600 hover:bg-teal-500 text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>دفتر الكاشير & الأرباح 💵</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBusinessId(currentBusiness.id);
                      setCurrentView('public_storefront');
                    }}
                    className="bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    <span>معاينة متجري كعميل</span>
                  </button>
                </>
              )}

              {/* زر المحفظة باللوحة العليا */}
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                title="فتح نافذة المحفظة المنبثقة"
              >
                <Wallet className="w-4 h-4 text-amber-300" />
                <span>{isMerchant ? 'محفظة نشاطي' : 'المحفظة'}</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  data-testid="dashboard-header-phases-btn"
                  onClick={() => setAdminActiveTabOverride('production_phases_center')}
                  className="bg-emerald-600/90 hover:bg-emerald-500 text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer border border-emerald-400/30"
                  title="فتح مركز التشغيل الإنتاجي المتكامل (المراحل 1-5)"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>المراحل 1-5 ✓</span>
                </button>
              )}

              {/* زر التسويق الذكي */}
              <button
                type="button"
                onClick={() => setSmartMarketingTargetBiz(currentBusiness || businesses[0])}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isMerchant ? 'تسويق نشاطي' : 'تسويق ذكي'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('directory')}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Store className="w-4 h-4" />
                <span>الرئيسية</span>
              </button>

              <div className="flex items-center gap-2">
                <InstallAppButton variant="dashboard" />
                <button
                  type="button"
                  onClick={logout}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs px-3 py-2 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                  title="تسجيل الخروج والعودة للزوار"
                >
                  <LogOut className="w-4 h-4 text-rose-400" />
                  <span>خروج</span>
                </button>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Public Sponsored Stories Feed Bar (Visible on public views) */}
      {!isDashboardView && <MobileSponsoredStoriesBar />}

      <main className="flex-1">
        {currentView === 'directory' && <DirectoryView />}

        {currentView === 'search_explore' && <DedicatedSearchExploreView />}

        {currentView === 'site_map' && <SiteMapView />}

        {currentView === 'contact_us' && <ContactUsView />}

        {currentView === 'member_messages' && <MemberMessagesView />}

        {currentView === 'mantygo_bidding' && <MantyGoBiddingView />}

        {currentView === 'public_storefront' && (
          <BusinessProfileHeader>
            {currentBusiness && <CatalogSection />}
          </BusinessProfileHeader>
        )}

        {isDashboardView && <UnifiedEnterpriseDashboard />}
      </main>

      {/* Modals & Non-Intrusive Ad Windows */}
      <CartDrawer />
      <LoginModal />
      <UserProfileModal isOpen={isUserProfileModalOpen} onClose={() => setIsUserProfileModalOpen(false)} />
      <SubscribeBusinessModal />
      <AdRequestModal />
      <WalletModal />
      <SmartMarketingModal />
      <SectorDevelopmentModal />
      <UnifiedBookingPaymentModal />
      <AIAutonomousOperationsModal />
      <MerchantIndispensableHubModal
        isOpen={isMerchantHubModalOpen}
        onClose={closeMerchantHubModal}
        initialTab={merchantHubInitialTab}
      />
      {canViewMerchantTools && <MerchantToastContainer />}

      {/* Live 22-Collection Full Backend Control Center Modal */}
      {isLiveBackendModalOpen && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          dir="rtl"
          data-testid="live-backend-modal"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-6xl max-h-[92vh] overflow-y-auto shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 sticky top-0 bg-slate-900 z-20">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
                <div>
                  <h2 className="text-base font-black text-white">
                    مركز قاعدة البيانات الحية والخادم الخلفي المتكامل (Full Backend — 22 Persisted Collections)
                  </h2>
                  <p className="text-xs text-slate-400">
                    جميع البيانات الحالية معتمدة وفعلية ومحفوظة لحظياً في ملف قاعدة البيانات الإنتاجية (.data/production-live-db.json)
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="close-live-backend-modal-btn"
                onClick={() => setIsLiveBackendModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ProductionPhasesControlPanel mode={isAdmin ? 'admin' : 'merchant'} />
          </div>
        </div>
      )}

      <LiveOperationsAndOrdersModal />

      {/* Modern MantiqatiX Footer (Shown only on public views) */}
      {!isDashboardView && (
        <footer className="bg-white border-t border-slate-200 mt-auto py-8" dir="rtl">
          <div className="max-w-[1720px] mx-auto px-8">
            <div className="flex flex-row items-center justify-between gap-4 text-xs text-slate-500">
              <div className="flex items-center gap-2.5 flex-wrap">
                <img
                  src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
                  alt="شعار MantiqatiX"
                  className="w-9 h-9 object-contain drop-shadow-xs"
                />
                <span className="font-black text-slate-900 text-sm">
                  منصة MantiqatiX (تسويق إلكتروني)
                </span>
                <span>•</span>
                <span>دليل شامل لـ 15 قطاعاً اقتصادياً وخدمياً في جميع المحافظات</span>
              </div>

              <div className="flex items-center gap-4 flex-wrap justify-center">
                <button
                  type="button"
                  onClick={() => setCurrentView('mantygo_bidding')}
                  className="text-emerald-700 hover:text-emerald-900 font-black flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>MantyGo والتفاوض الحي الفوري</span>
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setCurrentView('site_map')}
                  className="text-indigo-700 hover:text-indigo-900 font-black flex items-center gap-1 cursor-pointer"
                >
                  <Map className="w-3.5 h-3.5" />
                  <span>خريطة الموقع</span>
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setCurrentView('contact_us')}
                  className="text-emerald-700 hover:text-emerald-900 font-black flex items-center gap-1 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>تواصل معنا</span>
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => openMemberMessagingForTarget('business', currentBusiness?.id)}
                  className="text-indigo-700 hover:text-indigo-900 font-black flex items-center gap-1 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>رسائل الأعضاء</span>
                </button>
                <span>•</span>
                <a
                  href={requestCatalogViaAdminWhatsApp(currentBusiness)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>واتساب الإدارة</span>
                </a>
              </div>

              <div className="text-slate-400">
                جميع الحقوق محفوظة © {new Date().getFullYear()} MantiqatiX
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export default function App() {
  if (IS_PUBLIC_GITHUB_PAGES_BUILD) {
    return <PublicPagesLaunchGate />;
  }

  const content = (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );

  if (!GOOGLE_MAPS_API_KEY) {
    return content;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language="ar"
      region="EG"
      libraries={['marker', 'places', 'routes']}
    >
      {content}
    </APIProvider>
  );
}
