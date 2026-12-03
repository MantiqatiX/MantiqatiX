import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  Lock,
  Mail,
  UserRound,
  X,
} from 'lucide-react';

export const LoginModal: React.FC = () => {
  const {
    isLoginModalOpen,
    setIsLoginModalOpen,
    setIsOwnerPortalOpen,
    loginWithEmail,
    loginWithGoogle,
    registerWithEmail,
    isPasswordRecovery,
    requestPasswordReset,
    completePasswordRecovery,
    adminSettings,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isLoginModalOpen) return null;

  const adminPhone = String(adminSettings.adminWhatsApp || '').replace(/\D/g, '');
  const subscriptionRequestUrl = adminPhone
    ? `https://wa.me/${adminPhone}?text=${encodeURIComponent('أرغب في طلب تفعيل نشاطي على منصة منطقتي X')}`
    : '';

  const clearMessages = () => {
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleEmailSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearMessages();
    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }

    setBusy(true);
    try {
      const result = mode === 'signup'
        ? await registerWithEmail(fullName, email, password)
        : await loginWithEmail(email, password);

      if (!result.success) {
        setErrorMsg(result.error || 'تعذر إكمال العملية.');
      } else if (result.message) {
        setSuccessMsg(result.message || 'تم تنفيذ الطلب بنجاح.');
      }
    } catch {
      setErrorMsg('حدث خطأ غير متوقع. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    clearMessages();
    setBusy(true);
    try {
      const result = await loginWithGoogle();
      if (!result.success) setErrorMsg(result.error || 'تعذر بدء تسجيل الدخول باستخدام Google.');
    } catch {
      setErrorMsg('تعذر بدء تسجيل الدخول باستخدام Google.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    clearMessages();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMsg('اكتب بريدك الإلكتروني أولًا.');
      return;
    }
    setBusy(true);
    try {
      const result = await requestPasswordReset(normalizedEmail);
      if (result.success) setSuccessMsg('تم إرسال رابط استعادة كلمة المرور إذا كان البريد مسجلاً. راجع صندوق الوارد والرسائل غير المرغوب فيها.');
      else setErrorMsg(result.error || 'تعذر إرسال رابط الاستعادة.');
    } catch {
      setErrorMsg('تعذر إرسال رابط الاستعادة حاليًا.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverySubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearMessages();
    if (password.length < 8) {
      setErrorMsg('كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      const result = await completePasswordRecovery(password);
      if (result.success) {
        setSuccessMsg('تم تحديث كلمة المرور بنجاح.');
        setPassword('');
        setConfirmPassword('');
      } else {
        setErrorMsg(result.error || 'تعذر تحديث كلمة المرور.');
      }
    } catch {
      setErrorMsg('تعذر تحديث كلمة المرور حاليًا.');
    } finally {
      setBusy(false);
    }
  };

  const changeMode = (next: 'login' | 'signup') => {
    setMode(next);
    clearMessages();
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="mantiqatix-auth-title">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5 text-right" dir="rtl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 id="mantiqatix-auth-title" className="font-black text-lg text-slate-900">
              {isPasswordRecovery ? 'استعادة كلمة المرور' : mode === 'signup' ? 'إنشاء حساب جديد' : 'تسجيل الدخول إلى منطقتي X'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-5">
              حساب موحد للدخول إلى المنصة. الصلاحيات تُحدد من العضوية المعتمدة على الخادم.
            </p>
          </div>
          <button type="button" onClick={() => setIsLoginModalOpen(false)} className="w-9 h-9 shrink-0 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center justify-center" aria-label="إغلاق">
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 leading-5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {isPasswordRecovery ? (
          <form onSubmit={handleRecoverySubmit} className="space-y-4">
            <label className="block text-xs font-bold text-slate-700">
              كلمة المرور الجديدة
              <div className="relative mt-1">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-3 text-sm text-slate-900" />
              </div>
            </label>
            <label className="block text-xs font-bold text-slate-700">
              تأكيد كلمة المرور
              <input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 text-sm text-slate-900" />
            </label>
            <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2">
              {busy && <LoaderCircle className="w-4 h-4 animate-spin" />}
              حفظ كلمة المرور الجديدة
            </button>
          </form>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={handleGoogle} className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-bold text-sm rounded-2xl border-2 border-slate-200 hover:border-emerald-500 transition-all flex items-center justify-center gap-3">
              {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <span className="w-6 h-6 rounded-full border border-slate-200 text-red-600 font-black flex items-center justify-center">G</span>}
              <span>المتابعة باستخدام Google</span>
            </button>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-[11px] text-slate-400">أو باستخدام البريد الإلكتروني</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'signup' && (
                <label className="block text-xs font-bold text-slate-700">
                  الاسم الكامل
                  <div className="relative mt-1">
                    <UserRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                    <input type="text" required minLength={2} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-3 text-sm text-slate-900" placeholder="اكتب اسمك الكامل" />
                  </div>
                </label>
              )}
              <label className="block text-xs font-bold text-slate-700">
                البريد الإلكتروني
                <div className="relative mt-1">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  <input type="email" required autoComplete="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-3 text-sm text-slate-900" placeholder="name@example.com" />
                </div>
              </label>
              <label className="block text-xs font-bold text-slate-700">
                {mode === 'signup' ? 'كلمة المرور (8 أحرف على الأقل)' : 'كلمة المرور'}
                <div className="relative mt-1">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  <input type="password" required minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} dir="ltr" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-3 text-sm text-slate-900" placeholder="••••••••" />
                </div>
              </label>
              {mode === 'signup' && (
                <label className="block text-xs font-bold text-slate-700">
                  تأكيد كلمة المرور
                  <input type="password" required minLength={8} autoComplete="new-password" dir="ltr" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 text-sm text-slate-900" placeholder="••••••••" />
                </label>
              )}
              <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2">
                {busy && <LoaderCircle className="w-4 h-4 animate-spin" />}
                <span>{mode === 'signup' ? 'إنشاء الحساب' : 'تسجيل الدخول'}</span>
                {!busy && <ArrowRight className="w-4 h-4 rotate-180" />}
              </button>
            </form>

            {mode === 'login' && (
              <div className="text-center">
                <button type="button" disabled={busy} onClick={handlePasswordReset} className="text-xs font-bold text-slate-500 hover:text-emerald-700 disabled:opacity-50">
                  نسيت كلمة المرور؟
                </button>
              </div>
            )}

            <div className="text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <span>ليس لديك حساب؟{' '}
                  <button type="button" onClick={() => changeMode('signup')} className="font-black text-emerald-700 hover:text-emerald-900">إنشاء حساب جديد</button>
                </span>
              ) : (
                <span>لديك حساب بالفعل؟{' '}
                  <button type="button" onClick={() => changeMode('login')} className="font-black text-emerald-700 hover:text-emerald-900">تسجيل الدخول</button>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsLoginModalOpen(false);
                setIsOwnerPortalOpen(true);
              }}
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-3 text-xs font-black text-indigo-800 hover:bg-indigo-100 transition-colors"
              data-testid="open-owner-catalog-portal-btn"
            >
              🏪 صاحب نشاط؟ الدخول إلى بوابة إدارة النشاط
              <span className="block mt-1 text-[10px] font-medium text-indigo-700">للحسابات الموجودة والمعتمدة فقط · التحقق برمز البريد الإلكتروني</span>
            </button>

            {mode === 'signup' && subscriptionRequestUrl && (
              <a href={subscriptionRequestUrl} target="_blank" rel="noopener noreferrer" className="block text-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-black text-emerald-800 hover:bg-emerald-100">
                صاحب نشاط؟ اطلب تفعيل عضويتك عبر واتساب الإدارة
              </a>
            )}
          </>
        )}

        <div className="pt-3 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-500 leading-relaxed">
            إنشاء الحساب أو الدخول باستخدام Google لا يمنح صلاحيات إدارة أو ملكية نشاط تلقائيًا. يتم التحقق من العضوية والصلاحيات قبل فتح أي مساحة خاصة.
          </p>
        </div>
      </div>
    </div>
  );
};
