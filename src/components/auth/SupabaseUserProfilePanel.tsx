import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Mail, Phone, ShieldCheck, User, X } from 'lucide-react';
import type { SupabaseUserProfile } from '../../types';
import { normalizeSupabaseUserProfile } from '../../lib/supabaseUserProfile';
import { supabase } from '../../lib/supabaseClient';

interface SupabaseUserProfilePanelProps {
  userId: string;
  email: string;
  profile: SupabaseUserProfile;
  onClose: () => void;
  onSignOut: () => void;
}

export const SupabaseUserProfilePanel: React.FC<SupabaseUserProfilePanelProps> = ({
  userId,
  email,
  profile,
  onClose,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(profile.fullName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    setFullName(profile.fullName || '');
    setPhone(profile.phone || '');
  }, [userId, profile.fullName, profile.phone]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const normalizedName = fullName.trim();
    const normalizedPhone = phone.trim();
    if (normalizedName.length < 2 || normalizedName.length > 120) {
      setErrorMessage('اكتب اسماً من حرفين إلى 120 حرفاً.');
      return;
    }
    if (normalizedPhone.length > 40) {
      setErrorMessage('رقم التواصل أطول من الحد المسموح.');
      return;
    }
    if (!supabase) {
      setErrorMessage('اتصال Supabase غير متاح حالياً.');
      return;
    }

    setIsSaving(true);
    try {
      // Revalidate the active user before writing. user_metadata is user-editable
      // profile data and must never be an authorization or membership source.
      const { data: currentUserData, error: currentUserError } = await supabase.auth.getUser();
      if (currentUserError) throw currentUserError;
      const currentUser = currentUserData.user;
      if (!currentUser || currentUser.id !== userId) {
        throw new Error('انتهت جلسة الحساب. سجّل الدخول مرة أخرى.');
      }

      const currentMetadata = currentUser.user_metadata &&
        typeof currentUser.user_metadata === 'object' &&
        !Array.isArray(currentUser.user_metadata)
        ? currentUser.user_metadata
        : {};
      const { data, error } = await supabase.auth.updateUser({
        data: {
          ...currentMetadata,
          full_name: normalizedName,
          phone: normalizedPhone,
        },
      });
      if (error) throw error;

      const savedProfile = normalizeSupabaseUserProfile(data.user);
      setFullName(savedProfile.fullName || normalizedName);
      setPhone(savedProfile.phone || normalizedPhone);
      setSuccessMessage('تم حفظ بيانات الملف الشخصي في حسابك.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'تعذر حفظ بيانات الحساب.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-modal-overlay fixed inset-0 z-50 overflow-y-auto bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
      <section className="mx-modal-panel bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 text-right border border-slate-100" aria-labelledby="supabase-account-profile-title">
        <header className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 id="supabase-account-profile-title" className="font-black text-base text-slate-900">ملف الحساب الحقيقي</h3>
              <p className="text-[11px] text-slate-500 font-bold">مرتبط بهوية Supabase الحالية</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center" aria-label="إغلاق الملف الشخصي">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2">
          <div className="flex items-center gap-2 text-emerald-300 text-xs font-black">
            <ShieldCheck className="w-4 h-4" />
            <span>هوية موثقة — دون منح دور تلقائي</span>
          </div>
          <p className="text-[11px] leading-6 text-slate-200">الاسم ورقم التواصل بيانات يحررها صاحب الحساب. لا تُستخدم لإثبات عضوية أو صلاحية أو ملكية نشاط.</p>
        </div>

        {errorMessage && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">{errorMessage}</p>}
        {successMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800"><CheckCircle2 className="ml-1 inline h-4 w-4" />{successMessage}</p>}

        <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
          <div>
            <label htmlFor="supabase-profile-email" className="mb-1 block text-xs font-black text-slate-700">بريد الحساب</label>
            <div className="relative">
              <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="supabase-profile-email" type="email" value={email} readOnly disabled dir="ltr" className="w-full rounded-xl border border-slate-200 bg-slate-100 py-3 pl-3 pr-10 text-left text-xs text-slate-600" />
            </div>
            <p className="mt-1 text-[10px] text-slate-500">تغيير البريد يحتاج مسار تأكيد منفصل.</p>
          </div>
          <div>
            <label htmlFor="supabase-profile-name" className="mb-1 block text-xs font-black text-slate-700">الاسم الظاهر</label>
            <div className="relative">
              <User className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="supabase-profile-name" type="text" required minLength={2} maxLength={120} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-3 pr-10 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
            </div>
          </div>
          <div>
            <label htmlFor="supabase-profile-phone" className="mb-1 block text-xs font-black text-slate-700">هاتف التواصل (غير موثق)</label>
            <div className="relative">
              <Phone className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="supabase-profile-phone" type="tel" maxLength={40} autoComplete="tel" dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-3 pr-10 text-left text-xs text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
            <button type="button" onClick={onSignOut} className="rounded-xl border border-slate-300 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"><Lock className="ml-1 inline h-3.5 w-3.5" />تسجيل الخروج</button>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-3 text-xs font-bold text-slate-600 hover:bg-slate-100">إغلاق</button>
              <button type="submit" disabled={isSaving || !supabase} className="rounded-xl bg-emerald-700 px-5 py-3 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-60">{isSaving ? 'جارٍ الحفظ...' : 'حفظ البيانات'}</button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
};
