export interface PurchaseOrderMembership { membershipId: string; tenantId: string; businessId?: string; branchId?: string; role: string; }
export interface PurchaseOrderSession { supabaseMembershipStatus?: 'loading' | 'loaded' | 'unavailable'; supabaseMemberships?: PurchaseOrderMembership[]; supabaseActiveMembershipId?: string; }
export type PurchaseOrderAccess = { ok: true; membership: PurchaseOrderMembership } | { ok: false; reason: 'loading' | 'unavailable' | 'missing_business_membership' | 'ambiguous_membership' };
export function resolvePurchaseOrderAccess(session: PurchaseOrderSession, businessId: string): PurchaseOrderAccess {
  if (session.supabaseMembershipStatus === 'loading') return { ok: false, reason: 'loading' };
  if (session.supabaseMembershipStatus !== 'loaded') return { ok: false, reason: 'unavailable' };
  const matches = (session.supabaseMemberships ?? []).filter((m) => m.businessId === businessId && m.membershipId.trim() && m.tenantId.trim());
  if (session.supabaseActiveMembershipId) {
    const selected = matches.find((m) => m.membershipId === session.supabaseActiveMembershipId);
    if (selected) return { ok: true, membership: selected };
  }
  if (matches.length === 1) return { ok: true, membership: matches[0] };
  if (matches.length > 1) return { ok: false, reason: 'ambiguous_membership' };
  return { ok: false, reason: 'missing_business_membership' };
}
export function isPurchaseOrderApprover(role: string): boolean {
  return ['OWNER', 'BUSINESS_OWNER', 'ADMIN'].includes(role.trim().toUpperCase());
}

/** The backend routes high-value orders to PENDING_APPROVAL after submission. */
export function isPurchaseOrderApprovalPending(status: string): boolean {
  return ['SUBMITTED', 'PENDING_APPROVAL'].includes(status.trim().toUpperCase());
}
export function purchaseOrderErrorMessage(error: unknown): string {
  const e = error && typeof error === 'object' ? error as Record<string, unknown> : {};
  const message = typeof e.message === 'string' ? e.message.toLowerCase() : '';
  const context = e.context && typeof e.context === 'object' ? e.context as Record<string, unknown> : {};
  const status = Number(context.status ?? e.status ?? 0);
  if (status === 404 || /function.*not found|could not find the function|schema cache|does not exist/.test(message)) return 'خدمات أو مخطط P5 غير منشورين في قاعدة البيانات المرتبطة حالياً. لم يتم حفظ أي بيانات محلياً.';
  if (status === 401 || /unauthenticated|jwt/.test(message)) return 'انتهت جلسة الدخول أو لم تعد صالحة. سجّل الدخول ثم أعد المحاولة.';
  if (status === 403 || /forbidden|role_required|membership/.test(message)) return 'لا تملك عضوية نشطة تسمح بهذه العملية على النشاط أو الفرع المحدد.';
  if (status === 409 || /already exists|in use|over_received|not_approved|not_editable/.test(message)) return 'تعذر التنفيذ بسبب تعارض في الحالة أو تكرار رقم العملية أو تجاوز الكمية.';
  return 'تعذر إكمال العملية. تحقق من المدخلات والاتصال ثم أعد المحاولة.';
}
