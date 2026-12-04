import React from 'react';
import { publicAssetUrl } from '../utils/publicAssetUrl';
import { useApp } from '../context/AppContext';
import { InstallAppButton } from './common/InstallAppButton';
import { shouldShowNavbarLogin } from '../lib/supabaseUserProfile';
import {
  Store,
  LayoutDashboard,
  ShoppingBag,
  Sparkles,
  LogIn,
  LogOut,
  UserCheck,
  Crown,
  FileText,
  Layers,
  Megaphone,
  Map,
  MessageCircle,
  Mail,
  Wallet,
  Search,
  Car,
  ShieldCheck,
  Lock,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    businesses,
    selectedBusinessId,
    setSelectedBusinessId,
    cartItems,
    setIsCartOpen,
    authSession,
    logout,
    rolePermissions,
    setIsLoginModalOpen,
    setIsUserProfileModalOpen,
    unreadMessagesCount,
    setIsSubscribeModalOpen,
    setAdModalType,
    setAdminActiveTabOverride,
    setIsWalletModalOpen,
    currentBusiness,
    memberDirectMessages,
    openMemberMessagingForTarget,
  } = useApp();

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const { isAdmin, isMerchant, isCustomer, canViewMerchantTools } = rolePermissions;
  const isPlatformRoot = authSession.supabasePlatformAdminVerified === true;
  const showLoginAction = shouldShowNavbarLogin(authSession.role, authSession.supabaseUserId);
  const accountDisplayName = authSession.supabaseUserProfile?.fullName || authSession.userEmail || 'المستخدم';

  // Filter unread member messages to only the merchant's own business/account when logged in as subscriber
  const unreadMemberMsgsCount = memberDirectMessages.filter((m) => {
    if (m.isRead) return false;
    if (isMerchant) {
      return (
        (m.recipientType === 'business' && m.recipientId === authSession.businessId) ||
        (m.recipientType === 'subscriber' && m.recipientId === authSession.subscriberId)
      );
    }
    return true;
  }).length;

  return (
    <header className="mx-navbar sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      {/* Top Utility Announcement & Authentication Bar */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4 sm:px-6">
        <div className="max-w-[1720px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Right side: Platform official commercial identity */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Sparkles className="w-3 h-3 text-emerald-400" />
              <span>منصة MantiqaTix • الدليل التجاري والخدمي الشامل في مصر</span>
            </span>
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>تغطية متكاملة لجميع المحافظات والأنشطة التجارية المعتمدة</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Auth Session Status or Login Trigger */}
            {showLoginAction ? (
              <div className="flex items-center gap-2">
                <InstallAppButton />
                <button
                  type="button"
                  data-testid="navbar-login-btn"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1 rounded-lg text-[11px] flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>تسجيل الدخول / إنشاء حساب</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[11px]">
                {(isAdmin || isPlatformRoot) ? (
                  <button
                    type="button"
                    onClick={() => setCurrentView('super_admin')}
                    className="text-amber-300 hover:text-amber-200 font-bold flex items-center gap-1.5 cursor-pointer bg-amber-950/40 px-3 py-1 rounded-lg border border-amber-500/30"
                  >
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    <span>لوحة إدارة MantiqaTix</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsUserProfileModalOpen(true)}
                    className={`font-bold flex items-center gap-1.5 cursor-pointer px-3 py-1 rounded-lg border ${
                      isCustomer
                        ? 'text-sky-300 hover:text-sky-200 bg-sky-950/40 border-sky-500/30'
                        : 'text-emerald-300 hover:text-emerald-200 bg-emerald-950/40 border-emerald-500/30'
                    }`}
                    title="فتح الملف الشخصي"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>
                      {isCustomer ? `حساب العميل: ${authSession.subscriberName}` : isMerchant ? `نشاط: ${authSession.subscriberName}` : `حسابي: ${accountDisplayName}`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  تبديل الحساب
                </button>

                <div className="flex items-center gap-1.5">
                  <InstallAppButton />
                  <button
                    type="button"
                    onClick={logout}
                    className="text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer px-2 py-1 text-[11px] font-bold"
                    title="تسجيل الخروج"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>خروج</span>
                  </button>
                </div>
              </div>
            )}

            {/* Merchant & Admin Dashboard Quick Access */}
            {(canViewMerchantTools || isPlatformRoot) && (
              <button
                type="button"
                onClick={() => {
                  if (isAdmin || isPlatformRoot) {
                    setCurrentView('super_admin');
                  } else {
                    setCurrentView('merchant_admin');
                  }
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-300 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 px-3 py-1 rounded-lg cursor-pointer transition-all"
                title={isAdmin ? 'لوحة تحكم الإدارة العليا' : 'لوحة تحكم التاجر وإدارة المتجر'}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isAdmin ? 'لوحة تحكم الإدارة العليا' : 'لوحة تحكم نشاطي'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-[1720px] mx-auto px-8 py-2.5">
        <div className="flex flex-col gap-2.5">
          {/* Top Line: Logo, Role-Appropriate Context Switcher, Screen Mode, Wallet, Cart */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div
              onClick={() => {
                setCurrentView('directory');
              }}
              className="flex items-center gap-2.5 cursor-pointer group flex-shrink-0"
              title="الرئيسية والدليل الشامل"
              data-testid="navbar-brand-logo"
            >
              <img
                src={publicAssetUrl('/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png')}
                alt="شعار منصة MantiqatiX الرسمي"
                className="w-12 h-12 object-contain drop-shadow-md group-hover:scale-105 transition-transform shrink-0"
              />
              <div>
                <div className="flex items-baseline gap-1">
                  <h1 className="font-black text-lg text-slate-900 tracking-tight leading-tight">
                    منطقتي{' '}
                    <span className="text-red-700 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-300 text-sm font-black">
                      X
                    </span>
                  </h1>
                </div>
                <p className="text-[10px] text-slate-500 font-bold -mt-0.5 block">
                  MantiqatiX Business & Catalogs
                </p>
              </div>
            </div>

            {/* ROLE-BASED CONTEXT BAR:
                - Admin: Full 26-business dropdown (#biz-selector) + Dashboard button
                - Merchant (Subscriber): Strictly locked to ONLY their own business ("ويكون ظاهر نشاطه فقط")
                - Customer / Guest: Customer shopping indicator (no #biz-selector management dropdown, no dashboard button)
            */}
            {isAdmin && (
              <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-2xl p-1 max-w-md flex-initial shadow-xs">
                <select
                  id="biz-selector"
                  value={selectedBusinessId}
                  onChange={(e) => {
                    setSelectedBusinessId(e.target.value);
                    setCurrentView('public_storefront');
                  }}
                  className="bg-white text-xs font-black text-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-hidden cursor-pointer w-full truncate shadow-xs"
                  title="معاينة أي نشاط تجاري (صلاحية الأدمن)"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.category})
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setCurrentView('directory')}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      currentView === 'directory'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>الرئيسية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentView('super_admin')}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer flex items-center gap-1 bg-slate-900 text-amber-400 hover:bg-slate-800 shadow-xs"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>لوحة الأدمن</span>
                  </button>
                </div>
              </div>
            )}

            {isMerchant && currentBusiness && (
              <div
                data-testid="merchant-locked-business-bar"
                className="flex items-center gap-2 bg-emerald-50 border-2 border-emerald-500/40 rounded-2xl p-1.5 shadow-xs"
              >
                <div className="flex items-center gap-2 px-2.5 py-1 bg-white rounded-xl border border-emerald-200">
                  <img
                    src={currentBusiness.logoUrl}
                    alt={currentBusiness.name}
                    className="w-6 h-6 rounded-lg object-cover border border-emerald-200"
                  />
                  <div className="text-right">
                    <div className="text-[11px] font-black text-emerald-950 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span>نشاطي فقط: {currentBusiness.name}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBusinessId(currentBusiness.id);
                    setCurrentView('public_storefront');
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer flex items-center gap-1 ${
                    currentView === 'public_storefront'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>عرض متجري</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentView('merchant_admin')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer flex items-center gap-1 ${
                    currentView === 'merchant_admin'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-xs'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>لوحة تحكم نشاطي</span>
                </button>
              </div>
            )}

            {!isAdmin && !isMerchant && (
              <div
                data-testid="customer-mode-bar"
                className="flex items-center gap-1.5 bg-sky-50 border border-sky-200 rounded-2xl p-1.5 shadow-2xs"
              >
                <span className="px-2.5 py-1 rounded-xl bg-white border border-sky-200 text-[11px] font-black text-sky-900 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    {isCustomer
                      ? `وضع العميل النشط: ${authSession.subscriberName}`
                      : 'وضع التصفح والتسوق للعملاء'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentView('directory')}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    currentView === 'directory'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-sky-100 border border-sky-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>دليل الأنشطة</span>
                </button>
              </div>
            )}

            {/* Top Left Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* 1. "أرغب في اشتراك نشاطي" — Hidden if already logged in as a merchant managing their own business */}
              {!isMerchant && (
                <button
                  type="button"
                  onClick={() => setIsSubscribeModalOpen(true)}
                  className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 px-3 py-1.5 rounded-xl text-xs font-black shadow-md shadow-amber-500/25 border border-amber-300 transition-all hover:scale-102 active:scale-98 cursor-pointer flex-shrink-0"
                  title="تقديم طلب اشتراك نشاطك التجاري أو إضافته بالدليل"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-950" />
                  <span>أرغب في اشتراك نشاطي</span>
                </button>
              )}

              {/* 2. Admin Unread Messages Icon — Strictly visible ONLY to Admin */}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminActiveTabOverride('admin_inbox');
                    setCurrentView('super_admin');
                  }}
                  className="relative inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-xs border border-slate-700 cursor-pointer flex-shrink-0"
                  title={`صندوق رسائل الإدارة (${unreadMessagesCount} رسائل غير مقروءة)`}
                >
                  <Mail className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px]">صندوق الرسائل</span>
                  <span
                    className={`min-w-4 h-4 px-1 rounded-full flex items-center justify-center text-[10px] font-black ${
                      unreadMessagesCount > 0
                        ? 'bg-rose-500 text-white animate-pulse'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {unreadMessagesCount}
                  </span>
                </button>
              )}

              {/* 3. Wallet Button (Scoped to Customer's wallet, Merchant's business wallet, or Admin's wallet) */}
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-indigo-950 hover:bg-indigo-900 text-white px-3 py-1.5 rounded-xl text-xs font-black shadow-md border border-indigo-700/80 transition-all cursor-pointer flex-shrink-0"
                title="اضغط لفتح شاشة المحفظة المنبثقة"
                aria-label="فتح المحفظة"
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {isCustomer
                    ? 'محفظتي الشخصية'
                    : isMerchant
                    ? 'محفظة نشاطي'
                    : 'المحفظة'}
                </span>
              </button>

              {/* 4. Instant Search Explore Button */}
              <button
                type="button"
                onClick={() => setCurrentView('search_explore')}
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-xl text-xs font-black shadow-md border border-slate-700 transition-all hover:scale-102 cursor-pointer flex-shrink-0"
                title="فتح صفحة البحث اللحظي المباشر"
              >
                <Search className="w-3.5 h-3.5 text-amber-400" />
                <span>بحث فوري</span>
              </button>

              {/* 5. Shopping Cart Button */}
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 flex-shrink-0 cursor-pointer active:scale-95"
                aria-label="فتح سلة الطلبات"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>السلة</span>
                {totalCartCount > 0 && (
                  <span className="w-4 h-4 bg-amber-400 text-slate-950 font-black rounded-full flex items-center justify-center text-[10px]">
                    {totalCartCount}
                  </span>
                )}
              </button>

              {authSession.role === 'guest' && (
                <button
                  onClick={() => setIsLoginModalOpen(true)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>دخول الحساب</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Line: Navigation Items (Strictly filtered by role!) */}
          <div className="flex items-center justify-start overflow-x-auto pb-0.5 no-scrollbar">
            <nav className="mx-primary-nav flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-medium w-auto gap-1">
              {/* 1. الرئيسية والدليل الشامل (For Customer & Admin; for Merchant shows their storefront + directory) */}
              <button
                onClick={() => setCurrentView('directory')}
                className={`flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  currentView === 'directory'
                    ? 'bg-white text-emerald-700 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>الرئيسية والدليل الشامل</span>
              </button>

              {/* 1.5 صفحة MANTYGO والتفاوض الحي الفوري */}
              <button
                type="button"
                onClick={() => setCurrentView('mantygo_bidding')}
                className={`flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  currentView === 'mantygo_bidding'
                    ? 'bg-emerald-600 text-white font-black shadow-xs'
                    : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 font-black border border-emerald-200'
                }`}
              >
                <Car className="w-3.5 h-3.5 text-emerald-600" />
                <span>MantyGo والتفاوض الحي الفوري</span>
              </button>

              {/* Ad & Marketing Tools — Shown for Merchant & Admin */}
              {canViewMerchantTools && (
                <>
                  <button
                    onClick={() => setAdModalType('sponsored_ad')}
                    className="flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all text-slate-700 hover:bg-amber-50 hover:text-amber-800 font-bold cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-amber-600" />
                    <span>{isMerchant ? 'إعلان ممول لنشاطي' : 'تقديم اعلان ممول'}</span>
                  </button>

                  <button
                    onClick={() => setAdModalType('billboard_banner')}
                    className="flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all text-slate-700 hover:bg-purple-50 hover:text-purple-800 font-bold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>{isMerchant ? 'يافطة إعلانية لنشاطي' : 'حجز يافطة اعلانية'}</span>
                  </button>
                </>
              )}

              {/* 5. خريطة الموقع */}
              <button
                onClick={() => setCurrentView('site_map')}
                className={`flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  currentView === 'site_map'
                    ? 'bg-white text-emerald-700 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Map className="w-3.5 h-3.5 text-emerald-600" />
                <span>خريطة الموقع</span>
              </button>

              {/* 6. تواصل معنا */}
              <button
                onClick={() => setCurrentView('contact_us')}
                className={`flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  currentView === 'contact_us'
                    ? 'bg-white text-teal-700 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5 text-teal-600" />
                <span>تواصل معنا</span>
              </button>

              {/* 7. رسائل الأعضاء والأنشطة */}
              <button
                type="button"
                onClick={() =>
                  openMemberMessagingForTarget(
                    isMerchant ? 'business' : 'business',
                    isMerchant ? authSession.businessId : currentBusiness?.id
                  )
                }
                className={`flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  currentView === 'member_messages'
                    ? 'bg-white text-indigo-700 font-black shadow-xs'
                    : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 font-bold'
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isMerchant ? 'رسائل عملاء نشاطي' : 'مراسلة الأنشطة'}</span>
                {canViewMerchantTools && unreadMemberMsgsCount > 0 && (
                  <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                    {unreadMemberMsgsCount}
                  </span>
                )}
              </button>

              {/* 8. Merchant & Admin Dashboard Link */}
              {canViewMerchantTools && (
                <button
                  type="button"
                  onClick={() => {
                    if (isAdmin) {
                      setCurrentView('super_admin');
                    } else {
                      setCurrentView('merchant_admin');
                    }
                  }}
                  className="flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all bg-emerald-600 text-white hover:bg-emerald-500 font-black cursor-pointer shadow-xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isAdmin ? 'لوحة تحكم الإدارة' : 'لوحة تحكم نشاطي'}</span>
                </button>
              )}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
};
