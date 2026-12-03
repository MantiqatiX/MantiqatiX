import type { Session } from '@supabase/supabase-js';
import type { OwnerCatalogWorkspace } from './catalogAdminClient';
import {
  OFFICIAL_SUPABASE_PUBLISHABLE_KEY,
  OFFICIAL_SUPABASE_URL,
  supabase,
} from './supabaseClient';

export interface BranchCoordinates {
  latitude: number;
  longitude: number;
}

export interface SavedBranchLocation {
  latitude: number | null;
  longitude: number | null;
}

const BUSINESS_LOCATION_ROLES = new Set(['OWNER', 'BUSINESS_OWNER', 'ADMIN']);
const BRANCH_ADMIN_URL = new URL('/functions/v1/business-branch-admin', OFFICIAL_SUPABASE_URL).toString();

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function nullableCoordinate(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

/** Validates an explicitly supplied pair before it leaves the browser. */
export function normalizeBranchCoordinates(latitude: unknown, longitude: unknown): BranchCoordinates {
  const validInputType = (value: unknown) => typeof value === 'number' || typeof value === 'string';
  if (!validInputType(latitude) || !validInputType(longitude) ||
      (typeof latitude === 'string' && latitude.trim() === '') ||
      (typeof longitude === 'string' && longitude.trim() === '')) {
    throw new Error('BRANCH_COORDINATES_REQUIRED');
  }
  const normalizedLatitude = nullableCoordinate(latitude, -90, 90);
  const normalizedLongitude = nullableCoordinate(longitude, -180, 180);
  if (normalizedLatitude === null) throw new Error('INVALID_LATITUDE');
  if (normalizedLongitude === null) throw new Error('INVALID_LONGITUDE');
  return { latitude: normalizedLatitude, longitude: normalizedLongitude };
}

function assertWorkspacePermission(workspace: OwnerCatalogWorkspace): string {
  const role = String(workspace.role || '').trim().toUpperCase();
  if (workspace.isBranchScoped || !BUSINESS_LOCATION_ROLES.has(role)) {
    throw new Error('BRANCH_LOCATION_WRITE_FORBIDDEN');
  }
  const branchId = String(workspace.branchId || '').trim();
  if (!workspace.tenantId || !workspace.businessId || !branchId ||
      !workspace.branches.some((branch) => branch.id === branchId)) {
    throw new Error('BRANCH_LOCATION_SCOPE_REQUIRED');
  }
  return branchId;
}

async function getCurrentAccessToken(session: Session): Promise<string> {
  if (!supabase) throw new Error('SUPABASE_CLIENT_NOT_CONFIGURED');
  if (!session?.user?.id) throw new Error('AUTH_REQUIRED');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const currentSession = sessionData.session;
  if (!currentSession?.access_token || currentSession.user.id !== session.user.id) {
    throw new Error('AUTH_SESSION_CHANGED');
  }
  const { data, error } = await supabase.auth.getUser(currentSession.access_token);
  if (error) throw error;
  if (!data.user || data.user.id !== session.user.id || data.user.is_anonymous) {
    throw new Error('AUTH_SESSION_CHANGED');
  }
  return currentSession.access_token;
}

async function invokeBranchLocation(
  session: Session,
  workspace: OwnerCatalogWorkspace,
  action: 'READ_LOCATION' | 'UPDATE_LOCATION',
  coordinates?: BranchCoordinates,
): Promise<SavedBranchLocation> {
  const branchId = assertWorkspacePermission(workspace);
  const accessToken = await getCurrentAccessToken(session);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: 'Bearer ' + accessToken,
    'Content-Type': 'application/json',
  };
  if (OFFICIAL_SUPABASE_PUBLISHABLE_KEY) headers.apikey = OFFICIAL_SUPABASE_PUBLISHABLE_KEY;

  const response = await fetch(BRANCH_ADMIN_URL, {
    method: 'POST',
    headers,
    cache: 'no-store',
    credentials: 'omit',
    body: JSON.stringify({
      action,
      tenantId: workspace.tenantId,
      businessId: workspace.businessId,
      branchId,
      ...(coordinates ? { latitude: coordinates.latitude, longitude: coordinates.longitude } : {}),
    }),
  });

  let payload: Record<string, unknown>;
  try {
    payload = asRecord(await response.json());
  } catch {
    throw new Error('BRANCH_LOCATION_RESPONSE_INVALID');
  }
  if (!response.ok || payload.success !== true) {
    throw new Error(typeof payload.error === 'string' ? payload.error : 'BRANCH_LOCATION_REQUEST_FAILED');
  }

  const branch = asRecord(payload.branch);
  if (String(branch.id || '') !== branchId) throw new Error('BRANCH_LOCATION_RESPONSE_SCOPE_MISMATCH');
  const latitude = nullableCoordinate(branch.latitude, -90, 90);
  const longitude = nullableCoordinate(branch.longitude, -180, 180);
  if ((latitude === null) !== (longitude === null)) throw new Error('BRANCH_LOCATION_RESPONSE_INVALID');
  return { latitude, longitude };
}

/** Reads the selected branch's coordinates only through its authenticated owner-scoped Edge Function. */
export function loadOwnerBranchLocation(
  session: Session,
  workspace: OwnerCatalogWorkspace,
): Promise<SavedBranchLocation> {
  return invokeBranchLocation(session, workspace, 'READ_LOCATION');
}

/** Persists coordinates only for an active branch in the authenticated owner's own business. */
export function updateOwnerBranchLocation(
  session: Session,
  workspace: OwnerCatalogWorkspace,
  latitude: unknown,
  longitude: unknown,
): Promise<SavedBranchLocation> {
  const coordinates = normalizeBranchCoordinates(latitude, longitude);
  return invokeBranchLocation(session, workspace, 'UPDATE_LOCATION', coordinates);
}
