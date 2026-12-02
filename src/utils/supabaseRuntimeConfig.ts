export const DEMO_SUPABASE_PROJECT_REF = 'lkijdgqanbqjudiducjt';
export const DEMO_SUPABASE_URL = `https://${DEMO_SUPABASE_PROJECT_REF}.supabase.co`;

type SupabaseRuntimeConfig = {
  runtimeMode?: string | null;
  configuredUrl?: string | null;
  fallbackUrl?: string | null;
};

/**
 * Resolve the browser Supabase URL without ever falling back from an explicitly
 * configured DEMO runtime to the official Production project.
 */
export function resolveSupabaseUrl({
  runtimeMode,
  configuredUrl,
  fallbackUrl,
}: SupabaseRuntimeConfig): string {
  const mode = String(runtimeMode || '').trim().toLowerCase();
  const candidate = String(configuredUrl || '').trim();

  if (mode === 'demo') {
    if (!candidate) return '';
    try {
      const parsed = new URL(candidate);
      if (
        parsed.protocol !== 'https:' ||
        parsed.hostname.toLowerCase() !== `${DEMO_SUPABASE_PROJECT_REF}.supabase.co` ||
        parsed.username ||
        parsed.password ||
        parsed.port ||
        parsed.pathname !== '/' ||
        parsed.search ||
        parsed.hash
      ) {
        return '';
      }
      return parsed.origin;
    } catch {
      return '';
    }
  }

  return candidate || String(fallbackUrl || '').trim();
}

/** Extract the actual Supabase project ref from the configured API hostname. */
export function getSupabaseProjectRef(url: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) return '';
    return parsed.hostname.slice(0, -'.supabase.co'.length);
  } catch {
    return '';
  }
}
