import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { normalizeEmployeeLegalPending, type EmployeeLegalPendingDocument } from '../../lib/employeeLegalConsent';

interface EmployeeLegalConsentGateProps {
  userId: string;
  onSignOut: () => void;
}

export const EmployeeLegalConsentGate: React.FC<EmployeeLegalConsentGateProps> = ({ userId, onSignOut }) => {
  const [pending, setPending] = useState<EmployeeLegalPendingDocument[]>([]);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadPending = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
      const { data: sessionResult, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionResult.session || sessionResult.session.user.id !== userId) {
        throw new Error('AUTH_SESSION_CHANGED');
      }
      const { data, error } = await supabase.functions.invoke('employee-legal-onboarding', {
        body: { action: 'list' },
      });
      if (error) throw error;
      const documents = normalizeEmployeeLegalPending(data);
      setPending(documents);
      setCheckedIds([]);
    } catch (error) {
      setPending([]);
      setCheckedIds([]);
      const code = error instanceof Error ? error.message : '';
      setErrorMessage(code.includes('LEGAL_DOCUMENT_NOT_PUBLISHED')
        ? 'اتفاقية العمل المطلوبة لم تُنشر بعد أو لا توجد لها نسخة سارية. أبلغ مسؤول النظام؛ لن يتم تجاوز شرط الموافقة.'
        : 'تعذر التحقق من الاتفاقيات القانونية المطلوبة. لن يُسمح بمتابعة مساحة الموظف حتى يعود الاتصال الآمن بمركز الاتفاقيات.');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const toggleChecked = (versionId: string) => {
    setCheckedIds((current) => current.includes(versionId)
      ? current.filter((id) => id !== versionId)
      : [...current, versionId]);
  };

  const acceptPending = async () => {
    if (isSaving || pending.length === 0 || pending.some((doc) => !checkedIds.includes(doc.versionId))) return;
    setIsSaving(true);
    setErrorMessage('');
    try {
      if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
      const { data: sessionResult, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionResult.session || sessionResult.session.user.id !== userId) {
        throw new Error('AUTH_SESSION_CHANGED');
      }
      for (const document of pending) {
        const { error } = await supabase.functions.invoke('employee-legal-onboarding', {
          body: {
            action: 'accept',
            documentId: document.documentId,
            documentVersionId: document.versionId,
            deviceInfo: { application: 'MantiqatiX', surface: 'employee-legal-consent' },
          },
        });
        if (error) throw error;
      }
      await loadPending();
    } catch {
      setErrorMessage('لم يتم تسجيل جميع الموافقات. لم تُفتح مساحة الموظف. راجع حالة الاتصال ثم أعد المحاولة؛ ستظل الموافقات التي سُجلت بالفعل محفوظة.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isLoading && !errorMessage && pending.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-slate-950/90 p-3 backdrop-blur-sm sm:p-6" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="employee-legal-consent-title" data-testid="employee-legal-consent-gate">
      <section className="my-auto flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start gap-3 border-b border-slate-200 bg-slate-50 p-4 sm:p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-800"><ShieldCheck className="h-6 w-6" /></div>
          <div className="min-w-0 flex-1">
            <h2 id="employee-legal-consent-title" className="text-base font-black text-slate-950">مراجعة اتفاقيات العمل المطلوبة</h2>
            <p className="mt-1 text-xs leading-6 text-slate-600">يجب قراءة الوثائق القانونية السارية والموافقة عليها من حساب الموظف نفسه قبل استخدام مساحة العمل.</p>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {isLoading ? (
            <div className="flex min-h-40 items-center justify-center gap-2 text-sm font-bold text-slate-600"><LoaderCircle className="h-5 w-5 animate-spin" /> جارٍ التحقق من الاتفاقيات...</div>
          ) : errorMessage ? (
            <div role="alert" className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-7 text-rose-900">
              <div className="flex items-center gap-2 font-black"><AlertCircle className="h-5 w-5 shrink-0" /> تعذر التحقق القانوني</div>
              <p>{errorMessage}</p>
              <button type="button" onClick={() => void loadPending()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-rose-700 px-4 text-xs font-black text-white"><RefreshCw className="h-4 w-4" /> إعادة المحاولة</button>
            </div>
          ) : (
            <>
              {pending.map((document) => (
                <article key={document.versionId} className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-slate-900">{document.title}</h3>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-800">الإصدار {document.versionNumber}</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-7 text-slate-800 whitespace-pre-wrap" tabIndex={0} aria-label={document.title}>{document.content}</div>
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-800">
                    <input type="checkbox" checked={checkedIds.includes(document.versionId)} onChange={() => toggleChecked(document.versionId)} className="mt-1 h-4 w-4 shrink-0 accent-indigo-700" />
                    <span>قرأت الوثيقة أعلاه وأوافق على الالتزام بأحكامها. أسجل هذه الموافقة بنفسي من حساب الموظف.</span>
                  </label>
                </article>
              ))}
            </>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <button type="button" onClick={onSignOut} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 text-xs font-bold text-slate-700 hover:bg-white"><LogOut className="h-4 w-4" /> تسجيل الخروج</button>
          {!errorMessage && !isLoading ? (
            <button type="button" onClick={() => void acceptPending()} disabled={isSaving || pending.length === 0 || pending.some((doc) => !checkedIds.includes(doc.versionId))} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-xs font-black text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
              {isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {isSaving ? 'جارٍ تسجيل الموافقات...' : 'أوافق وأتابع'}
            </button>
          ) : null}
        </footer>
      </section>
    </div>
  );
};
