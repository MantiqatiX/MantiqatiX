import type { SupabaseUserProfile } from '../types';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : null;
}

function readOptionalText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim();
  return normalized || undefined;
}

/**
 * Read display-only profile fields from the current Supabase Auth user.
 * user_metadata is user-editable and must never be an authorization source.
 */
export function normalizeSupabaseUserProfile(user: unknown): SupabaseUserProfile {
  const userRecord = asRecord(user);
  const metadata = asRecord(userRecord?.user_metadata);
  if (!metadata) return {};

  const fullName = readOptionalText(metadata.full_name) ?? readOptionalText(metadata.name);
  const phone = readOptionalText(metadata.phone);
  return {
    ...(fullName ? { fullName } : {}),
    ...(phone ? { phone } : {}),
  };
}


/**
 * Supabase Auth identity is intentionally not an application role. A user whose
 * app role is still "guest" must nevertheless be able to open their own profile
 * once Supabase has authenticated their identity.
 */
export function shouldShowNavbarLogin(role: unknown, supabaseUserId: unknown): boolean {
  const hasSupabaseIdentity = typeof supabaseUserId === 'string' && supabaseUserId.trim().length > 0;
  return role === 'guest' && !hasSupabaseIdentity;
}
