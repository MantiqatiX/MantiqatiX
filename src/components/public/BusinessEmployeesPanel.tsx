import React, { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, LoaderCircle, RefreshCw, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { OwnerCatalogWorkspace } from '../../lib/catalogAdminClient';
import {
  createBusinessJobPosition, loadBusinessEmployees, upsertBusinessEmployee,
  type BusinessEmployee, type BusinessEmployeeSnapshot, type BusinessEmployeeStatus, type BusinessEmploymentType,
} from '../../lib/businessEmployeesClient';

interface BusinessEmployeesPanelProps { session: Session; workspace: OwnerCatalogWorkspace; }
const EMPTY_SNAPSHOT: BusinessEmployeeSnapshot = { positions: [], employees: [] };
const STATUS_LABELS: Record<BusinessEmployeeStatus, string> = {
  INVITED: 'دعوة معلقة', ACTIVE: 'نشط', SUSPENDED: 'موقوف مؤقتًا', ENDED: 'منتهية',
};
const EMPLOYMENT_LABELS: Record<BusinessEmploymentType, string> = {
  FULL_TIME: 'دوام كامل', PART_TIME: 'دوام جزئي', CONTRACT: 'تعاقد', TEMPORARY: 'مؤقت', INTERN: 'تدريب',
};

function friendlyEmployeeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : '';
  if (/BUSINESS_HR_FORBIDDEN/.test(raw)) return 'الحساب الحالي لا يملك صلاحية إدارة فريق العمل لهذا النشاط أو الفرع.';
  if (/AUTH_REQUIRED|AUTH_SESSION_CHANGED/.test(raw)) return 'انتهت جلسة الدخول. سجّل الدخول مرة أخرى.';
  if (/BUSINESS_TENANT_MISMATCH|BRANCH_BUSINESS_MISMATCH/.test(raw)) return 'نطاق النشاط أو الفرع غير صحيح. حدّث مساحة العمل ثم حاول مجددًا.';
  if (/ACTIVE_EMPLOYEE_REQUIRES_CONFIRMED_AUTH_USER|AUTH_USER_EMAIL_MISMATCH_OR_UNCONFIRMED/.test(raw)) return 'لا يمكن تفعيل الموظف قبل إنشاء حسابه وتأكيد البريد نفسه عبر تسجيل الدخول بالرمز.';
  if (/ACTIVE_POSITION_REQUIRED|POSITION_NOT_FOUND/.test(raw)) return 'الوظيفة المحددة غير نشطة أو لم تعد متاحة. حدّث قائمة الوظائف.';
  if (/EMPLOYEE_PERMISSION_ESCALATION/.test(raw)) return 'رفض الخادم الصلاحيات المطلوبة لأنها تتجاوز الحد المسموح للوظيفة.';
  if (/INVALID_POSITION|INVALID_POSITION_INPUT/.test(raw)) return 'راجع اسم الوظيفة ونوع التعاقد والبيانات المدخلة.';
  if (/INVALID_EMPLOYEE|INVALID_EMPLOYEE_INPUT/.test(raw)) return 'راجع اسم الموظف والبريد والهاتف والوظيفة المحددة.';
  if (/EMPLOYEE_NOT_FOUND/.test(raw)) return 'سجل الموظف غير موجود في مساحة العمل الحالية.';
  if (/SUPABASE_CLIENT_NOT_CONFIGURED/.test(raw)) return 'اتصال Supabase غير مهيأ على هذا الموقع.';
  return raw || 'تعذر إكمال العملية. حاول مرة أخرى.';
}
const statusClass = (status: BusinessEmployeeStatus): string =>
  status === 'ACTIVE' ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : status === 'INVITED' ? 'border-amber-200 bg-amber-50 text-amber-800'
      : status === 'SUSPENDED' ? 'border-rose-200 bg-rose-50 text-rose-800'
        : 'border-slate-200 bg-slate-100 text-slate-600';

export const BusinessEmployeesPanel: React.FC<BusinessEmployeesPanelProps> = ({ session, workspace }) => {
  const [snapshot, setSnapshot] = useState<BusinessEmployeeSnapshot>(EMPTY_SNAPSHOT);
  const [isLoading, setIsLoading] = useState(true);
  const [savingAction, setSavingAction] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [positionTitle, setPositionTitle] = useState('');
  const [positionDepartment, setPositionDepartment] = useState('');
  const [employmentType, setEmploymentType] = useState<BusinessEmploymentType>('FULL_TIME');
  const [employeeName, setEmployeeName] = useState('');
  const [employeeEmail, setEmployeeEmail] = useState('');
  const [employeePhone, setEmployeePhone] = useState('');
  const [employeePositionId, setEmployeePositionId] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMessage('');
    void loadBusinessEmployees(session, workspace)
      .then((result) => { if (active) setSnapshot(result); })
      .catch((error) => {
        if (active) { setSnapshot(EMPTY_SNAPSHOT); setErrorMessage(friendlyEmployeeError(error)); }
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [session.user.id, session.access_token, workspace.id, workspace.branchId, refreshKey]);

  useEffect(() => {
    const firstActivePosition = snapshot.positions.find((position) => position.isActive);
    if (!employeePositionId && firstActivePosition) setEmployeePositionId(firstActivePosition.id);
    else if (employeePositionId && !snapshot.positions.some((position) => position.id === employeePositionId && position.isActive)) {
      setEmployeePositionId(firstActivePosition?.id || '');
    }
  }, [employeePositionId, snapshot.positions]);

  const refresh = () => { setErrorMessage(''); setSuccessMessage(''); setRefreshKey((value) => value + 1); };

  const handleCreatePosition = async (event: React.FormEvent) => {
    event.preventDefault(); setErrorMessage(''); setSuccessMessage(''); setSavingAction('position');
    try {
      await createBusinessJobPosition(session, workspace, { title: positionTitle, department: positionDepartment, employmentType });
      setPositionTitle(''); setPositionDepartment('');
      setSuccessMessage('تم إنشاء الوظيفة بصلاحية أساسية محدودة: عرض الصفحة الرئيسية فقط.');
      setRefreshKey((value) => value + 1);
    } catch (error) { setErrorMessage(friendlyEmployeeError(error)); }
    finally { setSavingAction(''); }
  };

  const handleCreateInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!employeePositionId) { setErrorMessage('أنشئ وظيفة نشطة أولاً ثم اربط الموظف بها.'); return; }
    setErrorMessage(''); setSuccessMessage(''); setSavingAction('employee');
    try {
      await upsertBusinessEmployee(session, workspace, {
        positionId: employeePositionId, fullName: employeeName, email: employeeEmail,
        phone: employeePhone, status: 'INVITED',
      });
      setEmployeeName(''); setEmployeeEmail(''); setEmployeePhone('');
      setSuccessMessage('تم تسجيل الدعوة المعلقة في قاعدة البيانات. لم يتم إرسال بريد تلقائي من هذه الشاشة.');
      setRefreshKey((value) => value + 1);
    } catch (error) { setErrorMessage(friendlyEmployeeError(error)); }
    finally { setSavingAction(''); }
  };

  const handleStatusChange = async (employee: BusinessEmployee, status: BusinessEmployeeStatus) => {
    setErrorMessage(''); setSuccessMessage(''); setSavingAction(employee.id);
    try {
      await upsertBusinessEmployee(session, workspace, {
        employeeId: employee.id, positionId: employee.jobPositionId,
        fullName: employee.fullName, email: employee.email, phone: employee.phone,
        permissionOverrides: employee.permissionOverrides, status,
      });
      setSuccessMessage(status === 'ACTIVE'
        ? 'تم طلب التفعيل. قاعدة البيانات تتحقق من الحساب المؤكد والبريد المطابق.'
        : 'تم تحديث حالة الموظف وعضويته من خلال الخادم.');
      setRefreshKey((value) => value + 1);
    } catch (error) { setErrorMessage(friendlyEmployeeError(error)); }
    finally { setSavingAction(''); }
  };

  const branchName = workspace.branches.find((branch) => branch.id === workspace.branchId)?.name;
  const branchLabel = branchName || workspace.branchId || 'كل فروع النشاط';
  const activeEmployees = snapshot.employees.filter((employee) => employee.status === 'ACTIVE').length;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="business-employees-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"><Users className="h-5 w-5" /></div>
          <div><h3 id="business-employees-heading" className="text-sm font-black text-slate-900">فريق العمل والوظائف</h3><p className="mt-0.5 text-[11px] text-slate-500">{workspace.businessName} · {branchLabel}</p></div>
        </div>
        <button type="button" onClick={refresh} disabled={isLoading || Boolean(savingAction)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> تحديث الفريق</button>
      </div>

      <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-[11px] leading-6 text-indigo-950">
        <div className="mb-1 flex items-center gap-2 font-black"><ShieldCheck className="h-4 w-4" /> صلاحيات الموظف الافتراضية محدودة</div>
        الوظائف الجديدة من هذه الشاشة تُنشأ بصلاحية عرض الصفحة الرئيسية فقط. قوالب الوظائف الموجودة تظل كما هي؛ ولا يمكن تعديل الصلاحيات من هذه الواجهة. الخادم يتحقق من كل طلب ومن نطاق النشاط والفرع.
      </div>

      {errorMessage ? <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{errorMessage}</div> : null}
      {successMessage ? <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{successMessage}</div> : null}

      {isLoading ? (
        <div className="flex min-h-24 items-center justify-center gap-2 text-xs font-bold text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin text-emerald-700" /> تحميل الوظائف والموظفين من قاعدة البيانات...</div>
      ) : errorMessage ? (
        <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 text-[11px] leading-6 text-rose-700">لم يتم عرض أي بيانات مخزنة محليًا. أصلح صلاحية الخادم أو نطاق الفرع ثم حدّث القائمة.</div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-bold text-slate-500">الوظائف النشطة</p><p className="mt-1 text-xl font-black text-slate-900">{snapshot.positions.filter((position) => position.isActive).length}</p></div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-bold text-slate-500">إجمالي سجلات الموظفين</p><p className="mt-1 text-xl font-black text-slate-900">{snapshot.employees.length}</p></div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-bold text-slate-500">الموظفون النشطون</p><p className="mt-1 text-xl font-black text-slate-900">{activeEmployees}</p></div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <form onSubmit={(event) => void handleCreatePosition(event)} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h4 className="text-xs font-black text-slate-900">إضافة وظيفة</h4>
              <label className="block text-[11px] font-bold text-slate-700">اسم الوظيفة<input required minLength={2} maxLength={120} value={positionTitle} onChange={(event) => setPositionTitle(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-indigo-500" placeholder="مثال: كاشير" /></label>
              <label className="block text-[11px] font-bold text-slate-700">القسم<input maxLength={120} value={positionDepartment} onChange={(event) => setPositionDepartment(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-indigo-500" placeholder="مثال: المبيعات" /></label>
              <label className="block text-[11px] font-bold text-slate-700">نوع التعاقد<select value={employmentType} onChange={(event) => setEmploymentType(event.target.value as BusinessEmploymentType)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-indigo-500">{Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <button type="submit" disabled={savingAction !== '' || isLoading} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 text-xs font-black text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50">{savingAction === 'position' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} إنشاء الوظيفة</button>
            </form>

            <form onSubmit={(event) => void handleCreateInvitation(event)} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h4 className="text-xs font-black text-slate-900">تسجيل دعوة موظف</h4>
              <label className="block text-[11px] font-bold text-slate-700">الاسم الكامل<input required minLength={2} maxLength={160} value={employeeName} onChange={(event) => setEmployeeName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-indigo-500" /></label>
              <label className="block text-[11px] font-bold text-slate-700">البريد الإلكتروني<input required type="email" maxLength={254} dir="ltr" value={employeeEmail} onChange={(event) => setEmployeeEmail(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-left text-sm font-semibold outline-none focus:border-indigo-500" /></label>
              <label className="block text-[11px] font-bold text-slate-700">رقم الهاتف<input type="tel" maxLength={40} dir="ltr" value={employeePhone} onChange={(event) => setEmployeePhone(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-left text-sm font-semibold outline-none focus:border-indigo-500" /></label>
              <label className="block text-[11px] font-bold text-slate-700">الوظيفة<select required value={employeePositionId} onChange={(event) => setEmployeePositionId(event.target.value)} disabled={snapshot.positions.filter((position) => position.isActive).length === 0} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-50"><option value="">اختر وظيفة</option>{snapshot.positions.filter((position) => position.isActive).map((position) => <option key={position.id} value={position.id}>{position.title}</option>)}</select></label>
              <button type="submit" disabled={savingAction !== '' || isLoading || !employeePositionId} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-black text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{savingAction === 'employee' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} تسجيل الدعوة</button>
              <p className="text-[10px] leading-5 text-slate-500">يُسجل الموظف بحالة دعوة معلقة فقط. لا يُرسل بريد تلقائي هنا؛ ينشئ الموظف حسابه بنفس البريد عبر OTP أو Google، ثم يطلب المالك التفعيل.</p>
            </form>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-black text-slate-900">سجل الفريق</h4><span className="text-[10px] font-bold text-slate-500">{snapshot.employees.length} سجل</span></div>
            {snapshot.employees.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs font-bold text-slate-500">لا توجد دعوات أو سجلات موظفين لهذا النشاط أو الفرع بعد.</div>
            ) : (
              <div className="space-y-2">{snapshot.employees.map((employee) => <EmployeeRow key={employee.id} employee={employee} isSaving={savingAction === employee.id} disabled={savingAction !== '' || isLoading} onStatusChange={(status) => void handleStatusChange(employee, status)} />)}</div>
            )}
          </div>
        </>
      )}
    </section>
  );
};

interface EmployeeRowProps {
  employee: BusinessEmployee; isSaving: boolean; disabled: boolean;
  onStatusChange: (status: BusinessEmployeeStatus) => void;
}
const EmployeeRow: React.FC<EmployeeRowProps> = ({ employee, isSaving, disabled, onStatusChange }) => {
  const nextAction: BusinessEmployeeStatus | null = employee.status === 'ACTIVE' ? 'SUSPENDED'
    : employee.status === 'INVITED' || employee.status === 'SUSPENDED' ? 'ACTIVE' : null;
  const actionLabel = nextAction === 'ACTIVE' ? 'تفعيل بعد تأكيد البريد'
    : nextAction === 'SUSPENDED' ? 'إيقاف مؤقت' : '';
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-black text-slate-900">{employee.fullName}</p><span className={`rounded-full border px-2 py-0.5 text-[9px] font-black ${statusClass(employee.status)}`}>{STATUS_LABELS[employee.status]}</span></div>
        <p className="mt-1 break-all text-[11px] text-slate-600" dir="ltr">{employee.email}</p>
        <p className="mt-1 text-[10px] text-slate-500">{employee.positionTitle || 'وظيفة غير محددة'}{employee.phone ? ` · ${employee.phone}` : ''}</p>
      </div>
      {nextAction ? <button type="button" disabled={disabled} onClick={() => onStatusChange(nextAction)} className={`inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-[10px] font-black disabled:cursor-not-allowed disabled:opacity-50 ${nextAction === 'ACTIVE' ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'}`}>{isSaving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}{actionLabel}</button> : null}
    </article>
  );
};
