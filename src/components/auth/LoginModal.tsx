import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabaseClient';
import {
  getSupabaseMembershipDisplayRoles,
  isSupabaseProviderOwnerMembership,
} from '../../lib/supabaseMemberships';

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: 'عميل',
  OWNER: 'مالك نشاط',
  BUSINESS_OWNER: 'صاحب نشاط',
  ADMIN: 'إدارة المنصة',
  SUPER_ADMIN: 'الإدارة العليا',
  MANAGER: 'مدير نشاط',
  FINANCE_MANAGER: 'مدير مالي',
  SERVICE_PROVIDER: 'مقدم خدمة',
  STAFF: 'موظف',
  SUPPORT_MANAGER: 'مدير دعم',
  SUPPORT: 'دعم فني',
  EMPLOYEE: 'موظف',
};

export const LoginModal: React.FC = () => {
  const {
    isLoginModalOpen,
    setIsLoginModalOpen,
    authSession,
    selectSupabaseMembership,
    logout,
  } = useApp();

  const [email, setEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (authSession.userEmail) setEmail(authSession.userEmail);
  }, [authSession.userEmail]);

  if (!isLoginModalOpen) return null;

  const isAuthenticated = Boolean(authSession.supabaseUserId);
  const isPlatformAdmin = authSession.supabasePlatformAdminVerified === true;
  const memberships = authSession.supabaseMemberships || [];
  const activeRoles = memberships.length > 0
    ? getSupabaseMembershipDisplayRoles(memberships)
    : authSession.supabaseMembershipRoles || [];
  const getMembershipRoleLabel = (membership: (typeof memberships)[number]) =>
    isSupabaseProviderOwnerMembership(membership)
      ? 'صاحب نشاط / مقدم خدمة'
      : ROLE_LABELS[membership.role] || membership.role;
  const selectedMembership = memberships.find((membership) => membership.membershipId === authSession.supabaseActiveMembershipId);
  const membershipStatus = authSession.supabaseMembershipStatus;

  const handleWorkspaceSelection = (membershipId: string) => {
    const result = selectSupabaseMembership(membershipId);
    setNotice(result.success
      ? 'تم تحديد مساحة العمل الحالية. الاختيار لا يفتح لوحة تشغيل ولا يضيف صلاحيات.'
      : result.error || 'تعذر اختيار مساحة العمل.');
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setErrorMsg('اتصال Supabase غير متاح في هذه النسخة.');
      return;
    }
    setErrorMsg('');
    setNotice('');
    setIsGoogleLoading(true);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'تعذر بدء تسجيل الدخول عبر Google.');
      setIsGoogleLoading(false);
    }
  };

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) {
      setErrorMsg('اتصال Supabase غير متاح في هذه النسخة.');
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setErrorMsg('اكتب بريدًا إلكترونيًا صحيحًا.');
      return;
    }

    setErrorMsg('');
    setNotice('');
    setIsSending(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
        },
      });
      if (error) throw error;
      setPendingEmail(normalizedEmail);
      setOtp('');
      setNotice('تم إرسال رمز التحقق إلى بريدك الإلكتروني. أدخل الرمز المرسل لإكمال الدخول.');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'تعذر إرسال رمز التحقق.');
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !pendingEmail) {
      setErrorMsg('ابدأ بطلب رمز تحقق جديد.');
      return;
    }
    const token = otp.trim().replace(/\s+/g, '');
    if (!/^\d{6,8}$/.test(token)) {
      setErrorMsg('أدخل رمز التحقق المكوّن من 6 إلى 8 أرقام كما وصلك في البريد.');
      return;
    }

    setErrorMsg('');
    setNotice('');
    setIsVerifying(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token,
        type: 'email',
      });
      if (error) throw error;
      if (!data.session || !data.user) {
        throw new Error('تم استلام رد التحقق دون إنشاء جلسة. أعد المحاولة.');
      }
      setNotice('تم التحقق من البريد وإنشاء جلسة آمنة. جارٍ قراءة العضويات النشطة المرتبطة بحسابك.');
      setPendingEmail('');
      setOtp('');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'رمز التحقق غير صحيح أو انتهت صلاحيته.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSignOut = () => {
    setErrorMsg('');
    setNotice('');
    logout();
  };

  return (
    <div
      className="mx-modal-overlay fixed inset-0 z-50 overflow-y-auto bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
      dir="rtl"
    >
      <div className="mx-modal-panel bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 text-right border border-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">الدخول الآمن إلى MantiqatiX</h3>
              <p className="text-[11px] text-slate-500 font-bold">تحقق حقيقي عبر Supabase Auth</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsLoginModalOpen(false)}
            className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors"
            aria-label="إغلاق نافذة الدخول"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2">
          <div className="flex items-center gap-2 text-emerald-300 text-xs font-black">
            <ShieldCheck className="w-4 h-4" />
            <span>هوية الحساب مستقلة عن صلاحيات المنصة</span>
          </div>
          <p className="text-xs leading-6 text-slate-200">
            يمكنك الدخول بحساب Google أو رمز بريد لمرة واحدة. بعد التحقق نقرأ عضوياتك النشطة من قاعدة البيانات؛ ولا يتم اختيار دور العميل أو التاجر أو الإدارة من المتصفح.
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {notice && (
          <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {isAuthenticated ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>تم توثيق الحساب</span>
              </div>
              <p className="text-xs text-emerald-900 font-bold" dir="ltr">{authSession.userEmail}</p>
              <div className="text-[11px] text-emerald-800">
                {membershipStatus === 'loading'
                  ? 'جارٍ تحميل العضويات النشطة المرتبطة بكل مساحات العمل...'
                  : membershipStatus === 'unavailable'
                    ? 'تعذر قراءة العضويات من الخادم. لم يتم منح أي صلاحيات.'
                    : memberships.length > 0
                      ? `تم العثور على ${memberships.length} عضوية نشطة:`
                      : 'لا توجد عضوية نشطة مرتبطة بهذا الحساب.'}
              </div>
              {activeRoles.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {activeRoles.map((role) => (
                    <span key={role} className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-black text-emerald-900">
                      {ROLE_LABELS[role] || role}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {membershipStatus === 'loaded' && memberships.length > 0 && (
              <section aria-label="اختيار مساحة العمل" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="space-y-1">
                  <h4 className="text-xs font-black text-slate-900">اختر مساحة العمل</h4>
                  <p className="text-[10px] leading-5 text-slate-500">يمكن اختيار النشاط والفرع الحاليين. الاختيار لا يمنح صلاحيات؛ جميع العمليات تحتاج تحققًا من الخادم.</p>
                </div>
                <div className="space-y-2">
                  {memberships.map((membership) => {
                    const selected = membership.membershipId === authSession.supabaseActiveMembershipId;
                    const scope = [
                      membership.tenantId,
                      membership.businessId ? `نشاط: ${membership.businessId}` : 'نطاق النشاط: عام',
                      membership.branchId ? `فرع: ${membership.branchId}` : 'كل الفروع المسموح بها',
                    ].join(' • ');
                    return (
                      <button
                        key={membership.membershipId}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleWorkspaceSelection(membership.membershipId)}
                        className={`w-full rounded-xl border p-3 text-right transition-colors ${selected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-slate-900">{getMembershipRoleLabel(membership)}</span>
                          <span className={`text-[10px] font-black ${selected ? 'text-emerald-700' : 'text-slate-500'}`}>{selected ? 'محددة حاليًا' : 'اختيار مساحة العمل'}</span>
                        </span>
                        <span className="mt-1 block break-all text-[10px] leading-5 text-slate-600" dir="ltr">{scope}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedMembership && (
                  <p className="text-[10px] font-bold text-emerald-800">
                    المساحة المختارة: {getMembershipRoleLabel(selectedMembership)} — {selectedMembership.tenantId}
                  </p>
                )}
              </section>
            )}

            {isPlatformAdmin ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-900 text-xs font-black">
                  <ShieldCheck className="w-4 h-4" />
                  <span>تم التحقق من صلاحية مدير المنصة</span>
                </div>
                <p className="text-[11px] leading-6 text-emerald-900">
                  تم إثبات الصلاحية من سجل الإدارة الخاص في قاعدة البيانات، وليس من اسم الدور أو بيانات المتصفح.
                </p>
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-6 text-amber-900">
                  لوحة الإدارة الإنتاجية ما زالت قيد ربط بياناتها وعملياتها بقاعدة Supabase. لن نعرض بيانات DEMO أو بيانات المتصفح باعتبارها بيانات إنتاج، ولن نفتح أدوات الإدارة قبل اكتمال الحماية والاختبارات.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-900 text-xs font-black">
                  <Store className="w-4 h-4" />
                  <span>تفعيل لوحات التشغيل</span>
                </div>
                <p className="text-[11px] leading-6 text-amber-900">
                  تم توثيق الهوية فقط. لا يتم فتح لوحة التاجر أو الإدارة حتى يتم اختيار مساحة عمل وقراءة عضويتها وصلاحياتها من الخادم.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-black text-slate-700 hover:bg-slate-50"
            >
              تسجيل الخروج من الحساب
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              data-testid="unified-gmail-signin-btn"
              disabled={isGoogleLoading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full min-h-12 py-3.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 border-2 border-slate-200 hover:border-slate-300 font-black text-sm rounded-2xl shadow-sm transition-all flex items-center justify-center gap-3"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.14v3.15C3.12 21.32 7.21 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.25c-.25-.72-.38-1.49-.38-2.25s.13-1.53.38-2.25V6.6H1.14C.41 8.08 0 9.77 0 12s.41 3.92 1.14 5.4l4.14-3.15z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.21 0 3.12 2.68 1.14 6.6l4.14 3.15c.95-2.84 3.6-4.95 6.72-4.95z" />
              </svg>
              <span>{isGoogleLoading ? 'جارٍ التحويل إلى Google...' : 'المتابعة باستخدام Google'}</span>
            </button>

            <div className="relative flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-bold text-slate-400">أو استخدم البريد الإلكتروني</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {!pendingEmail ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <label htmlFor="mantiqatix-auth-email" className="block text-xs font-black text-slate-700">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="mantiqatix-auth-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    dir="ltr"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full min-h-12 rounded-xl border border-slate-300 bg-slate-50 pr-10 pl-3 py-3 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSending}
                  className="w-full min-h-11 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isSending ? 'جارٍ إرسال الرمز...' : 'إرسال رمز التحقق إلى البريد'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                  أرسلنا رسالة الدخول إلى <strong dir="ltr">{pendingEmail}</strong>. لو وصل لك رمز أدخله هنا، ولو وصل لك رابط افتحه لإكمال الدخول.
                </div>
                <label htmlFor="mantiqatix-auth-otp" className="block text-xs font-black text-slate-700">
                  رمز التحقق
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="mantiqatix-auth-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    required
                    maxLength={8}
                    pattern="[0-9]{6,8}"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                    placeholder="000000"
                    className="w-full min-h-12 rounded-xl border border-slate-300 bg-slate-50 pr-10 pl-3 py-3 text-center text-lg tracking-[0.35em] font-black text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isVerifying}
                  className="w-full min-h-11 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isVerifying ? 'جارٍ تأكيد الرمز...' : 'تأكيد الرمز والدخول'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEmail('');
                    setOtp('');
                    setErrorMsg('');
                    setNotice('');
                  }}
                  className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  تغيير البريد الإلكتروني
                </button>
              </form>
            )}
          </div>
        )}

        <div className="border-t border-slate-100 pt-3 text-[10px] leading-5 text-slate-500">
          حساب العميل يمكن إنشاؤه بالبريد. ربط صاحب النشاط يتطلب عضوية نشطة واعتماد طلب النشاط، أما صلاحية الإدارة فلا تُمنح بمجرد إنشاء حساب أو تأكيد البريد.
        </div>
      </div>
    </div>
  );
};
