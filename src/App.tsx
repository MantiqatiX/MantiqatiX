import React, { useState, useEffect } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AppProvider, useApp } from './context/AppContext';
import { computeLaptopLayoutLock, DESKTOP_REFERENCE_WIDTH } from './utils/desktopLayoutLock';
import { generateAiSmartSvgDataUri } from './utils/aiImageCompletionEngine';
import { Navbar } from './components/Navbar';
import { DirectoryView } from './components/DirectoryView';
import { InstallAppButton } from './components/common/InstallAppButton';
import { MobileSponsoredStoriesBar } from './components/mobile/MobileSponsoredStoriesBar';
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

const LoginModal = React.lazy(() =>
  import('./components/auth/LoginModal').then((module) => ({ default: module.LoginModal }))
);
const UserProfileModal = React.lazy(() =>
  import('./components/auth/UserProfileModal').then((module) => ({
    default: module.UserProfileModal,
  }))
);
const MerchantToastContainer = React.lazy(() =>
  import('./components/common/MerchantToastContainer').then((module) => ({
    default: module.MerchantToastContainer,
  }))
);
const BusinessProfileHeader = React.lazy(() =>
  import('./components/storefront/BusinessProfileHeader').then((module) => ({
    default: module.BusinessProfileHeader,
  }))
);
const CatalogSection = React.lazy(() =>
  import('./components/storefront/CatalogSection').then((module) => ({
    default: module.CatalogSection,
  }))
);
const UnifiedEnterpriseDashboard = React.lazy(() =>
  import('./components/admin/UnifiedEnterpriseDashboard').then((module) => ({
    default: module.UnifiedEnterpriseDashboard,
  }))
);
const SiteMapView = React.lazy(() =>
  import('./components/SiteMapView').then((module) => ({ default: module.SiteMapView }))
);
const ContactUsView = React.lazy(() =>
  import('./components/ContactUsView').then((module) => ({ default: module.ContactUsView }))
);
const MemberMessagesView = React.lazy(() =>
  import('./components/MemberMessagesView').then((module) => ({ default: module.MemberMessagesView }))
);
const MantyGoBiddingView = React.lazy(() =>
  import('./components/MantyGoBiddingView').then((module) => ({ default: module.MantyGoBiddingView }))
);
const DedicatedSearchExploreView = React.lazy(() =>
  import('./components/search/DedicatedSearchExploreView').then((module) => ({
    default: module.DedicatedSearchExploreView,
  }))
);
const ProductionPhasesControlPanel = React.lazy(() =>
  import('./components/common/ProductionPhasesControlPanel').then((module) => ({
    default: module.ProductionPhasesControlPanel,
  }))
);

const AppSectionLoading: React.FC = () => (
  <div
    className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-600"
    role="status"
    aria-live="polite"
  >
    <span
      className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-600"
      aria-hidden="true"
    />
    <span>جارٍ تحميل القسم...</span>
  </div>
);



const CartDrawer = React.lazy(() =>
  import('./components/cart/CartDrawer').then((module) => ({ default: module.CartDrawer }))
);
const SubscribeBusinessModal = React.lazy(() =>
  import('./components/common/SubscribeBusinessModal').then((module) => ({
    default: module.SubscribeBusinessModal,
  }))
);
const AdRequestModal = React.lazy(() =>
  import('./components/common/AdRequestModal').then((module) => ({ default: module.AdRequestModal }))
);
const WalletModal = React.lazy(() =>
  import('./components/common/WalletModal').then((module) => ({ default: module.WalletModal }))
);
const SmartMarketingModal = React.lazy(() =>
  import('./components/common/SmartMarketingModal').then((module) => ({
    default: module.SmartMarketingModal,
  }))
);
const SectorDevelopmentModal = React.lazy(() =>
  import('./components/common/SectorDevelopmentModal').then((module) => ({
    default: module.SectorDevelopmentModal,
  }))
);
const UnifiedBookingPaymentModal = React.lazy(() =>
  import('./components/common/UnifiedBookingPaymentModal').then((module) => ({
    default: module.UnifiedBookingPaymentModal,
  }))
);
const AIAutonomousOperationsModal = React.lazy(() =>
  import('./components/common/AIAutonomousOperationsModal').then((module) => ({
    default: module.AIAutonomousOperationsModal,
  }))
);
const MerchantIndispensableHubModal = React.lazy(() =>
  import('./components/merchant/MerchantIndispensableHubModal').then((module) => ({
    default: module.MerchantIndispensableHubModal,
  }))
);
const LiveOperationsAndOrdersModal = React.lazy(() =>
  import('./components/common/LiveOperationsAndOrdersModal').then((module) => ({
    default: module.LiveOperationsAndOrdersModal,
  }))
);

const useDeferredMount = (shouldLoad: boolean): boolean => {
  const [hasLoaded, setHasLoaded] = useState(shouldLoad);
  useEffect(() => {
    if (shouldLoad) setHasLoaded(true);
  }, [shouldLoad]);
  return hasLoaded;
};

class LazyContentErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('MantiqatiX interface rendering error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6" dir="rtl">
          <section
            className="w-full max-w-lg rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm"
            role="alert"
            aria-live="assertive"
          >
            <h1 className="text-xl font-black text-slate-900">تعذر تحميل جزء من المنصة</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              قد يكون الاتصال بالإنترنت انقطع أو حدث خطأ أثناء تشغيل هذه الشاشة.
              أعد تحميل الصفحة للمحاولة مرة أخرى.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-slate-900 px-6 py-3 text-sm font-black text-white transition hover:bg-emerald-700"
            >
              إعادة تحميل الصفحة
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

const MainContent: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    adminSettings,
    currentBusiness,
    businesses,
    subscribers,
    requestCatalogViaAdminWhatsApp,
    isCartOpen,
    isLoginModalOpen,
    isUserProfileModalOpen,
    isSubscribeModalOpen,
    adModalType,
    isWalletModalOpen,
    smartMarketingTargetBiz,
    sectorDevelopmentTargetGroup,
    bookingModalState,
    isAIAutonomousModalOpen,
    isLiveOperationsModalOpen,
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

  // Lazy-load large modal modules only after the user opens them once.
  // Keep them mounted after the first open so their local form state is preserved.
  const mountLoginModal = useDeferredMount(isLoginModalOpen);
  const mountUserProfileModal = useDeferredMount(isUserProfileModalOpen);
  const mountCartDrawer = useDeferredMount(isCartOpen);
  const mountSubscribeModal = useDeferredMount(isSubscribeModalOpen);
  const mountAdRequestModal = useDeferredMount(Boolean(adModalType));
  const mountWalletModal = useDeferredMount(isWalletModalOpen);
  const mountSmartMarketingModal = useDeferredMount(Boolean(smartMarketingTargetBiz));
  const mountSectorDevelopmentModal = useDeferredMount(Boolean(sectorDevelopmentTargetGroup));
  const mountBookingModal = useDeferredMount(Boolean(bookingModalState.isOpen));
  const mountAIAutonomousModal = useDeferredMount(isAIAutonomousModalOpen);
  const mountMerchantHubModal = useDeferredMount(isMerchantHubModalOpen);
  const mountLiveOperationsModal = useDeferredMount(isLiveOperationsModalOpen);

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

      <React.Suspense fallback={<AppSectionLoading />}>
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
      </React.Suspense>

      {/* Modals & Non-Intrusive Ad Windows */}
      {mountLoginModal && (
        <React.Suspense fallback={null}>
          <LoginModal />
        </React.Suspense>
      )}
      {mountUserProfileModal && (
        <React.Suspense fallback={null}>
          <UserProfileModal
            isOpen={isUserProfileModalOpen}
            onClose={() => setIsUserProfileModalOpen(false)}
          />
        </React.Suspense>
      )}

      {mountCartDrawer && (
        <React.Suspense fallback={null}>
          <CartDrawer />
        </React.Suspense>
      )}
      {mountSubscribeModal && (
        <React.Suspense fallback={null}>
          <SubscribeBusinessModal />
        </React.Suspense>
      )}
      {mountAdRequestModal && (
        <React.Suspense fallback={null}>
          <AdRequestModal />
        </React.Suspense>
      )}
      {mountWalletModal && (
        <React.Suspense fallback={null}>
          <WalletModal />
        </React.Suspense>
      )}
      {mountSmartMarketingModal && (
        <React.Suspense fallback={null}>
          <SmartMarketingModal />
        </React.Suspense>
      )}
      {mountSectorDevelopmentModal && (
        <React.Suspense fallback={null}>
          <SectorDevelopmentModal />
        </React.Suspense>
      )}
      {mountBookingModal && (
        <React.Suspense fallback={null}>
          <UnifiedBookingPaymentModal />
        </React.Suspense>
      )}
      {mountAIAutonomousModal && (
        <React.Suspense fallback={null}>
          <AIAutonomousOperationsModal />
        </React.Suspense>
      )}
      {mountMerchantHubModal && (
        <React.Suspense fallback={null}>
          <MerchantIndispensableHubModal
            isOpen={isMerchantHubModalOpen}
            onClose={closeMerchantHubModal}
            initialTab={merchantHubInitialTab}
          />
        </React.Suspense>
      )}
      {canViewMerchantTools && (
        <React.Suspense fallback={null}>
          <MerchantToastContainer />
        </React.Suspense>
      )}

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

            <React.Suspense fallback={<AppSectionLoading />}>
              <ProductionPhasesControlPanel mode={isAdmin ? 'admin' : 'merchant'} />
            </React.Suspense>
          </div>
        </div>
      )}

      {mountLiveOperationsModal && (
        <React.Suspense fallback={null}>
          <LiveOperationsAndOrdersModal />
        </React.Suspense>
      )}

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
  const content = (
    <AppProvider>
      <LazyContentErrorBoundary>
        <MainContent />
      </LazyContentErrorBoundary>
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
