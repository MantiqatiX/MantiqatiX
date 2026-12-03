import type { Session } from '@supabase/supabase-js';
import type { OwnerCatalogWorkspace } from './catalogAdminClient';
import { supabase } from './supabaseClient';

type UnknownRecord = Record<string, unknown>;
export type BusinessEmployeeStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'ENDED';
export type BusinessEmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'TEMPORARY' | 'INTERN';

export interface BusinessEmployeeScope { tenantId: string; businessId: string; branchId: string; }
export interface BusinessJobPosition {
  id: string; tenantId: string; businessId: string; branchId: string | null;
  title: string; description: string; department: string; employmentType: BusinessEmploymentType;
  isHiring: boolean; isActive: boolean; createdAt?: string;
}
export interface BusinessEmployee {
  id: string; tenantId: string; businessId: string; branchId: string | null; userId?: string;
  jobPositionId: string; positionTitle: string; fullName: string; email: string; phone: string;
  status: BusinessEmployeeStatus; permissionOverrides: Record<string, unknown>; hiredAt?: string; endedAt?: string;
}
export interface BusinessEmployeeSnapshot { positions: BusinessJobPosition[]; employees: BusinessEmployee[]; }

/** Fail closed: only the exact build-time string "true" enables the HR panel. */
export function isEmployeeManagementEnabled(value: unknown): boolean {
  return value === 'true';
}

const DEFAULT_PERMISSION_TEMPLATE = { modules: { HOME: ['view'] } };
const EMPLOYMENT_TYPES = new Set<BusinessEmploymentType>(['FULL_TIME','PART_TIME','CONTRACT','TEMPORARY','INTERN']);
const EMPLOYEE_STATUSES = new Set<BusinessEmployeeStatus>(['INVITED','ACTIVE','SUSPENDED','ENDED']);

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : null;
}
function textValue(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }
function optionalText(value: unknown): string | undefined { return textValue(value) || undefined; }
function matchesScope(row: UnknownRecord, scope: BusinessEmployeeScope): boolean {
  if (textValue(row.tenant_id) !== scope.tenantId || textValue(row.business_id) !== scope.businessId) return false;
  return !scope.branchId || textValue(row.branch_id) === scope.branchId;
}
function assertScope(scope: BusinessEmployeeScope): void {
  if (!scope.tenantId || !scope.businessId) throw new Error('EMPLOYEE_WORKSPACE_SCOPE_REQUIRED');
}
async function assertCurrentUser(session: Session): Promise<void> {
  if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
  if (!session?.user?.id) throw new Error('AUTH_REQUIRED');
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user || data.user.id !== session.user.id) throw new Error('AUTH_SESSION_CHANGED');
}

/** Strictly normalize caller-scoped output; never read roles or permission claims from rows. */
export function normalizeBusinessEmployeeSnapshot(value: unknown, scope: BusinessEmployeeScope): BusinessEmployeeSnapshot {
  const payload = asRecord(value);
  if (!payload || !Array.isArray(payload.positions) || !Array.isArray(payload.employees)) {
    throw new Error('INVALID_EMPLOYEE_SNAPSHOT');
  }
  const positions: BusinessJobPosition[] = [];
  const positionIds = new Set<string>();
  for (const raw of payload.positions) {
    const row = asRecord(raw);
    if (!row || !matchesScope(row, scope)) continue;
    const id = textValue(row.id);
    const title = textValue(row.title);
    const employmentType = textValue(row.employment_type).toUpperCase() as BusinessEmploymentType;
    if (!id || !title || !EMPLOYMENT_TYPES.has(employmentType) || positionIds.has(id)) continue;
    positionIds.add(id);
    positions.push({
      id, tenantId: textValue(row.tenant_id), businessId: textValue(row.business_id),
      branchId: optionalText(row.branch_id) || null, title, description: textValue(row.description),
      department: textValue(row.department), employmentType, isHiring: row.is_hiring === true,
      isActive: row.is_active === true, createdAt: optionalText(row.created_at),
    });
  }
  const employees: BusinessEmployee[] = [];
  const employeeIds = new Set<string>();
  for (const raw of payload.employees) {
    const row = asRecord(raw);
    if (!row || !matchesScope(row, scope)) continue;
    const id = textValue(row.id);
    const jobPositionId = textValue(row.job_position_id);
    const fullName = textValue(row.full_name);
    const email = textValue(row.email).toLowerCase();
    const status = textValue(row.status).toUpperCase() as BusinessEmployeeStatus;
    if (!id || !jobPositionId || !fullName || !email || !EMPLOYEE_STATUSES.has(status) || employeeIds.has(id)) continue;
    employeeIds.add(id);
    employees.push({
      id, tenantId: textValue(row.tenant_id), businessId: textValue(row.business_id),
      branchId: optionalText(row.branch_id) || null, userId: optionalText(row.user_id),
      jobPositionId, positionTitle: textValue(row.position_title), fullName, email,
      phone: textValue(row.phone), status, permissionOverrides: asRecord(row.permission_overrides) || {},
      hiredAt: optionalText(row.hired_at), endedAt: optionalText(row.ended_at),
    });
  }
  return { positions, employees };
}

/** Reads only through the authenticated, server-side business/branch authorization RPC. */
export async function loadBusinessEmployees(session: Session, workspace: OwnerCatalogWorkspace): Promise<BusinessEmployeeSnapshot> {
  assertScope(workspace);
  await assertCurrentUser(session);
  if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
  const { data, error } = await supabase.rpc('mnty_business_employee_list_scoped', {
    p_tenant_id: workspace.tenantId, p_business_id: workspace.businessId, p_branch_id: workspace.branchId || null,
  });
  if (error) throw error;
  return normalizeBusinessEmployeeSnapshot(data, workspace);
}

/** New positions are deliberately capped at HOME:view until a reviewed permission editor is delivered. */
export async function createBusinessJobPosition(
  session: Session, workspace: OwnerCatalogWorkspace,
  input: { title: string; department: string; employmentType: BusinessEmploymentType; description?: string },
): Promise<void> {
  assertScope(workspace);
  await assertCurrentUser(session);
  if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
  const title = input.title.trim();
  const department = input.department.trim();
  const description = (input.description || '').trim();
  if (title.length < 2 || title.length > 120 || department.length > 120 || description.length > 2000 ||
      !EMPLOYMENT_TYPES.has(input.employmentType)) throw new Error('INVALID_POSITION_INPUT');
  const { error } = await supabase.rpc('mnty_business_employee_position_upsert', {
    p_tenant_id: workspace.tenantId, p_business_id: workspace.businessId, p_title: title,
    p_description: description, p_department: department, p_employment_type: input.employmentType,
    p_permission_template: DEFAULT_PERMISSION_TEMPLATE, p_is_hiring: false, p_is_active: true,
    p_branch_id: workspace.branchId || null, p_position_id: null,
  });
  if (error) throw error;
}

/** Client never supplies user_id or permission_overrides; the RPC resolves confirmed accounts by email. */
export async function upsertBusinessEmployee(
  session: Session, workspace: OwnerCatalogWorkspace,
  input: { employeeId?: string; positionId: string; fullName: string; email: string; phone?: string; status: BusinessEmployeeStatus; permissionOverrides?: Record<string, unknown> },
): Promise<void> {
  assertScope(workspace);
  await assertCurrentUser(session);
  if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const phone = (input.phone || '').trim();
  if (fullName.length < 2 || fullName.length > 160 || email.length < 3 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length > 40 || !input.positionId ||
      !EMPLOYEE_STATUSES.has(input.status)) throw new Error('INVALID_EMPLOYEE_INPUT');
  const { error } = await supabase.rpc('mnty_business_employee_upsert', {
    p_tenant_id: workspace.tenantId, p_business_id: workspace.businessId,
    p_job_position_id: input.positionId, p_full_name: fullName, p_email: email, p_phone: phone,
    p_user_id: null, p_status: input.status, p_permission_overrides: input.permissionOverrides || {},
    p_branch_id: workspace.branchId || null, p_employee_id: input.employeeId || null,
  });
  if (error) throw error;
}
