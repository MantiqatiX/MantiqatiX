/** Translate trusted employee RPC error codes into actionable Arabic UI messages. */
export function businessEmployeeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (/LEGAL_CONSENT_REQUIRED/.test(raw)) {
    return 'تعذر التفعيل: يجب على الموظف قبول اتفاقية العمل السارية من حسابه الشخصي أولاً.';
  }
  if (/LEGAL_DOCUMENT_NOT_PUBLISHED/.test(raw)) {
    return 'تعذر التفعيل: اتفاقية الموظف المطلوبة غير منشورة أو لا توجد لها نسخة سارية. راجع مسؤول الاتفاقيات القانونية.';
  }
  if (/LEGAL_AUTH_MISMATCH/.test(raw)) {
    return 'تعذر التفعيل بسبب تعارض في هوية طلب التحقق القانوني. أوقف المحاولة واطلب مراجعة مسؤول النظام؛ لا تعِد طلب موافقة الموظف قبل إصلاح المشكلة.';
  }
  if (/LEGAL_AUTH_REQUIRED/.test(raw)) {
    return 'تعذر التحقق من الموافقة القانونية بسبب انتهاء جلسة المصادقة. سجّل الدخول مجدداً ثم أعد المحاولة.';
  }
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
  return 'تعذر إكمال العملية بسبب خطأ غير متوقع. حاول لاحقاً، وإذا استمرت المشكلة تواصل مع الدعم.';
}
