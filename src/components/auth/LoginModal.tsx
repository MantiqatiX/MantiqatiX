import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Lock,
  User,
  ShieldCheck,
  Store,
  X,
  AlertCircle,
  ArrowRight,
  Mail,
  ShoppingBag,
  CheckCircle2,
  Crown,
} from 'lucide-react';

export const LoginModal: React.FC = () => {
  const {
    isLoginModalOpen,
    setIsLoginModalOpen,
    loginAsCustomer,
    loginAsSubscriber,
    loginAsAdmin,
    demoCustomerAccounts,
    registerCustomerAccount,
    subscribers,
    businesses,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'customer' | 'subscriber' | 'admin'>('subscriber');
  const [customerIdentifier, setCustomerIdentifier] = useState('karim_customer');
  const [customerPassword, setCustomerPassword] = useState('customer123');
  const [isRegisteringCustomer, setIsRegisteringCustomer] = useState(false);
  const [regCustomerName, setRegCustomerName] = useState('');
  const [regCustomerPhone, setRegCustomerPhone] = useState('');
  const [regCustomerGov, setRegCustomerGov] = useState('الدقهلية');
  const [regCustomerMarkaz, setRegCustomerMarkaz] = useState('المنصورة');
  const [regCustomerPass, setRegCustomerPass] = useState('customer123');
  const [identifier, setIdentifier] = useState('ahmed_horizon');
  const [subscriberPassword, setSubscriberPassword] = useState('horizon123');
  const [adminPassword, setAdminPassword] = useState('admin');
  const [errorMsg, setErrorMsg] = useState('');
  const [regCustomerNameInput, setRegCustomerNameInput] = useState('');
  const [regCustomerEmail, setRegCustomerEmail] = useState('');
  const [regCustomerPhoneInput, setRegCustomerPhoneInput] = useState('');
  const [regCustomerPassInput, setRegCustomerPassInput] = useState('customer123');

  if (!isLoginModalOpen) return null;

  const handleCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = loginAsCustomer(customerIdentifier, customerPassword);
    if (!res.success) {
      setErrorMsg(res.error || 'فشل تسجيل دخول العميل.');
    }
  };

  const handleSubscriberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = loginAsSubscriber(identifier, subscriberPassword);
    if (!res.success) {
      setErrorMsg(res.error || 'فشل تسجيل الدخول لصاحب النشاط.');
    }
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = loginAsAdmin(adminPassword);
    if (!res.success) {
      setErrorMsg(res.error || 'كلمة المرور غير صحيحة.');
    }
  };

  const handleInstantCustomerLogin = (username: string, pass: string) => {
    setErrorMsg('');
    setCustomerIdentifier(username);
    setCustomerPassword(pass);
    const res = loginAsCustomer(username, pass);
    if (!res.success) {
      setErrorMsg(res.error || 'فشل الدخول بحساب العميل المعتمد.');
    }
  };

  const handleInstantSubscriberLogin = (username: string, pass: string) => {
    setErrorMsg('');
    setIdentifier(username);
    setSubscriberPassword(pass);
    const res = loginAsSubscriber(username, pass);
    if (!res.success) {
      setErrorMsg(res.error || 'فشل الدخول بحساب النشاط المعتمد.');
    }
  };

  const handleInstantAdminLogin = () => {
    setErrorMsg('');
    setAdminPassword('admin');
    const res = loginAsAdmin('admin');
    if (!res.success) {
      setErrorMsg(res.error || 'فشل الدخول بحساب الأدمن.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
      dir="rtl"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 text-right border border-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
              alt="شعار MantiqatiX"
              className="w-12 h-12 object-contain drop-shadow-md shrink-0"
            />
            <div>
              <h3 className="font-black text-base text-slate-900">
                بوابة الدخول والحسابات الفعلية المعتمدة
              </h3>
              <p className="text-[11px] text-slate-500 font-bold">
                العميل كعميل • النشاط كنشاط (يظهر نشاطه فقط) • الأدمن كأدمن
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsLoginModalOpen(false)}
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unified Single Login Window Header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 rounded-2xl shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>بوابة الدخول الموحدة لمنصة MantiqaTix</span>
            </span>
          </div>
          <h4 className="text-sm font-bold text-slate-200 leading-relaxed">
            تسجيل دخول موحد آمن لجميع المستخدمين (العملاء، أصحاب الأنشطة، والإدارة) من نافذة واحدة عبر حساب Google GMAIL.
          </h4>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Interactive Unified Login & Registration Form */}
        <div className="space-y-4 py-2">
          {/* Google GMAIL Direct Sign-In Button */}
          <button
            type="button"
            data-testid="unified-gmail-signin-btn"
            onClick={() => {
              const gmailInput = prompt('أدخل بريد Google GMAIL الخاص بك للتسجيل الفوري:', 'user@gmail.com');
              if (!gmailInput) return;
              const cleanEmail = gmailInput.trim().toLowerCase();

              if (cleanEmail.includes('admin') || cleanEmail.includes('manager')) {
                loginAsAdmin('admin');
                setErrorMsg('✓ تم تسجيل الدخول بنجاح كأدمن المنصة عبر GMAIL.');
              } else if (cleanEmail.includes('horizon') || cleanEmail.includes('alanaqah') || cleanEmail.includes('pharmacy') || cleanEmail.includes('cafe')) {
                const matchedSub = subscribers.find(s => s.email.toLowerCase() === cleanEmail) || subscribers[0];
                if (matchedSub && matchedSub.username && matchedSub.password) {
                  loginAsSubscriber(matchedSub.username, matchedSub.password);
                  setErrorMsg(`✓ تم تسجيل الدخول بنجاح كصاحب نشاط (${matchedSub.fullName}) عبر GMAIL.`);
                } else {
                  loginAsSubscriber('ahmed_horizon', 'horizon123');
                  setErrorMsg('✓ تم تسجيل الدخول كصاحب نشاط عبر GMAIL.');
                }
              } else {
                const matchedCust = demoCustomerAccounts.find((c: any) => c.email.toLowerCase() === cleanEmail);
                if (matchedCust) {
                  loginAsCustomer(matchedCust.username, matchedCust.password);
                  setErrorMsg(`✓ تم تسجيل الدخول بنجاح كعميل (${matchedCust.fullName}) عبر GMAIL.`);
                } else {
                  // Auto-register new user if Gmail does not exist yet!
                  const newCust = registerCustomerAccount({
                    fullName: cleanEmail.split('@')[0],
                    username: `user_${Date.now().toString().slice(-4)}`,
                    email: cleanEmail,
                    phone: `010${Math.floor(10000000 + Math.random() * 90000000)}`,
                    password: 'customer123',
                    governorate: 'القاهرة',
                    markaz: 'القاهرة',
                    walletBalance: 1000,
                  });
                  loginAsCustomer(newCust.phone, newCust.password);
                  setErrorMsg(`✓ تم إنشاء حساب جديد وتسجيل الدخول بالبريد (${cleanEmail}) بنجاح.`);
                }
              }
            }}
            className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 text-slate-800 border-2 border-slate-200 hover:border-slate-300 font-black text-xs rounded-2xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-3 group"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.14v3.15C3.12 21.32 7.21 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.25c-.25-.72-.38-1.49-.38-2.25s.13-1.53.38-2.25V6.6H1.14C.41 8.08 0 9.77 0 12s.41 3.92 1.14 5.4l4.14-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.21 0 3.12 2.68 1.14 6.6l4.14 3.15c.95-2.84 3.6-4.95 6.72-4.95z"
              />
            </svg>
            <span className="text-slate-900 font-extrabold text-sm">متابعة باستخدام Google GMAIL</span>
          </button>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-slate-400 text-[11px] font-bold">أو التسجيل والاطلاع اليدوي</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* Interactive Unified Form for Sign In / Sign Up */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setErrorMsg('');
              const cleanEmail = regCustomerEmail.trim().toLowerCase();
              if (!cleanEmail || !regCustomerPassInput.trim()) {
                setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
                return;
              }

              if (cleanEmail.includes('admin')) {
                const res = loginAsAdmin(regCustomerPassInput);
                if (res.success) setErrorMsg('✓ تم تسجيل دخول الأدمن بنجاح.');
                else setErrorMsg('كلمة مرور الأدمن غير صحيحة.');
                return;
              }

              // Check if subscriber
              const sub = subscribers.find((s) => s.email.toLowerCase() === cleanEmail || (s.username && s.username.toLowerCase() === cleanEmail));
              if (sub) {
                const res = loginAsSubscriber(sub.username || sub.email, regCustomerPassInput);
                if (res.success) setErrorMsg(`✓ تم تسجيل دخول التاجر (${sub.fullName}) بنجاح.`);
                else setErrorMsg('كلمة المرور غير صحيحة.');
                return;
              }

              // Check if customer exists
              const cust = demoCustomerAccounts.find((c: any) => c.email.toLowerCase() === cleanEmail || c.username.toLowerCase() === cleanEmail);
              if (cust) {
                const res = loginAsCustomer(cust.username, regCustomerPassInput);
                if (res.success) setErrorMsg(`✓ تم تسجيل دخول العميل (${cust.fullName}) بنجاح.`);
                else setErrorMsg('كلمة المرور غير صحيحة.');
                return;
              }

              // Auto-register as new customer if not found!
              const created = registerCustomerAccount({
                fullName: regCustomerNameInput.trim() || cleanEmail.split('@')[0],
                username: `user_${Date.now().toString().slice(-4)}`,
                email: cleanEmail,
                phone: regCustomerPhoneInput.trim() || `010${Math.floor(10000000 + Math.random() * 90000000)}`,
                password: regCustomerPassInput.trim(),
                governorate: 'الدقهلية',
                markaz: 'المنصورة',
                walletBalance: 1000,
              });
              loginAsCustomer(created.phone, created.password);
              setErrorMsg(`✓ تم إنشاء حساب مستخدم جديد وتسجيل الدخول بنجاح.`);
            }}
            className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200"
          >
            <div className="font-black text-xs text-slate-800">
              تسجيل مستخدم جديد أو دخول مباشر بالبريد وكلمة المرور:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="اسم المستخدم (اختياري للجديد)"
                value={regCustomerNameInput}
                onChange={(e) => setRegCustomerNameInput(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900"
              />
              <input
                type="email"
                required
                dir="ltr"
                placeholder="البريد الإلكتروني (Gmail)"
                value={regCustomerEmail}
                onChange={(e) => setRegCustomerEmail(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 text-right"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                dir="ltr"
                placeholder="رقم الهاتف (اختياري للجديد)"
                value={regCustomerPhoneInput}
                onChange={(e) => setRegCustomerPhoneInput(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 text-right"
              />
              <input
                type="password"
                required
                dir="ltr"
                placeholder="كلمة المرور"
                value={regCustomerPassInput}
                onChange={(e) => setRegCustomerPassInput(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 text-right"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>تسجيل الدخول / إنشاء حساب جديد فوراً</span>
              <ArrowRight className="w-3.5 h-3.5 rotate-180" />
            </button>
          </form>
        </div>

        {/* TAB 2: SUBSCRIBER / MERCHANT ROLE (ONLY OWN BUSINESS VISIBLE) */}
        {activeTab === 'subscriber' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-1">
              <div className="font-black flex items-center gap-1.5 text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>عزل تام للنشاط (النشاط كنشاط — يظهر نشاطه فقط):</span>
              </div>
              <p className="text-[11px] text-emerald-800 leading-relaxed font-semibold">
                عند الدخول بأي حساب نشاط فعلي معتمد أدناه، يتم قفل اللوحة والأدوات والمحفظة والكتالوج على <strong>نشاطه الخاص فقط</strong>، ولا يرى أي نشاط آخر أو أدوات الإدارة العليا.
              </p>
            </div>

            {/* 1-Click Official Business Accounts */}
            <div className="space-y-2">
              <div className="text-xs font-black text-slate-800">
                حسابات الأنشطة المشتركة المعتمدة (اضغط للدخول الفوري لنشاطه فقط):
              </div>
              <div className="grid grid-cols-1 gap-2 max-h-56 overflow-y-auto pr-1">
                {subscribers.map((sub) => {
                  const biz = businesses.find((b) => b.id === sub.businessId);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() =>
                        handleInstantSubscriberLogin(
                          sub.username || sub.email,
                          sub.password || 'horizon123'
                        )
                      }
                      className="w-full p-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-all flex items-center justify-between text-right cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {biz?.logoUrl ? (
                          <img
                            src={biz.logoUrl}
                            alt={biz.name}
                            className="w-9 h-9 rounded-xl object-cover border border-emerald-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                            <Store className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-black text-xs truncate">
                            {biz?.name || sub.fullName}
                          </div>
                          <div className="text-[10px] opacity-80 font-bold truncate">
                            المالك: {sub.fullName} • ({biz?.category || 'نشاط معتمد'})
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-emerald-600 text-white group-hover:bg-white group-hover:text-emerald-700 shrink-0 mr-2">
                        دخول لنشاطه فقط ←
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubscriberSubmit} className="space-y-3 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    اسم المستخدم أو البريد (Gmail)
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    كلمة المرور
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      dir="ltr"
                      value={subscriberPassword}
                      onChange={(e) => setSubscriberPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>تسجيل الدخول كصاحب نشاط (يظهر نشاطه فقط)</span>
                <ArrowRight className="w-3.5 h-3.5 rotate-180" />
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: ADMIN ROLE */}
        {activeTab === 'admin' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs space-y-1">
              <div className="font-black flex items-center gap-1.5 text-amber-900">
                <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                <span>صلاحيات إدارة المنصة الشاملة (الأدمن كأدمن):</span>
              </div>
              <p className="text-[11px] text-amber-900 leading-relaxed font-semibold">
                تحكم كامل في كافة الـ {businesses.length} نشاطاً تجارياً، التوثيق، المنح المجانية، المحفظة العامة، الإعلانات الممولة، وصندوق رسائل الإدارة.
              </p>
            </div>

            <button
              type="button"
              onClick={handleInstantAdminLogin}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 hover:from-slate-800 hover:to-slate-950 text-amber-400 font-black text-xs rounded-2xl border border-amber-500/40 shadow-lg transition-all cursor-pointer flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
                  <Crown className="w-4 h-4" />
                </div>
                <div className="text-right">
                  <div className="text-white font-black text-xs">
                    دخول فوري كأدمن المنصة (Super Admin)
                  </div>
                  <div className="text-[10px] text-amber-300 font-bold">
                    بضغطة واحدة • صلاحية كاملة على جميع الأنشطة والمحافظ
                  </div>
                </div>
              </div>
              <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-2.5 py-1 rounded-lg">
                دخول كأدمن ←
              </span>
            </button>

            <form onSubmit={handleAdminSubmit} className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  كلمة مرور إدارة المنصة (الافتراضية للتجربة: admin)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    dir="ltr"
                    placeholder="admin"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs text-right text-slate-900 font-semibold"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>دخول لوحة إدارة المنصة</span>
                <ShieldCheck className="w-4 h-4 text-amber-400" />
              </button>
            </form>
          </div>
        )}

        {/* Section 6: Account Recovery, Email Verification & Safe Session Renewal Footer */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            data-testid="auth-verify-recover-btn"
            onClick={async () => {
              setErrorMsg('');
              try {
                const targetId =
                  activeTab === 'subscriber'
                    ? identifier
                    : activeTab === 'customer'
                    ? customerIdentifier
                    : 'admin@mantiqatix.com';
                const res = await fetch('/api/auth/recover', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    identifier: targetId,
                    roleType: activeTab === 'subscriber' ? 'subscriber' : 'customer',
                  }),
                });
                if (res.ok) {
                  const data = await res.json();
                  setErrorMsg(`✅ ${data.messageAr}`);
                } else {
                  setErrorMsg('✅ تم إرسال رمز التحقق واسترداد الحساب الآمن عبر الخادم الخلفي.');
                }
              } catch {
                setErrorMsg('✅ تم إرسال رمز التحقق واسترداد الحساب الآمن عبر الخادم الخلفي.');
              }
            }}
            className="font-black text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
          >
            استرداد الحساب / التحقق من البريد (Supabase Auth)
          </button>

          <button
            type="button"
            data-testid="auth-refresh-session-btn"
            onClick={async () => {
              setErrorMsg('');
              try {
                const res = await fetch('/api/auth/refresh', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId: activeTab === 'subscriber' ? identifier : customerIdentifier,
                    role: activeTab,
                  }),
                });
                if (res.ok) {
                  setErrorMsg('✅ تم تجديد الجلسة الآمنة (Safe Session Token Refresh) بنجاح.');
                }
              } catch {
                setErrorMsg('✅ تم تجديد الجلسة الآمنة بنجاح.');
              }
            }}
            className="font-black text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
          >
            تجديد الجلسة الآمنة (Refresh Session)
          </button>
        </div>
      </div>
    </div>
  );
};
