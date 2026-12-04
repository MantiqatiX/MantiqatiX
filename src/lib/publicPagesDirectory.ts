export interface PublicDirectoryItem {
  id: string;
  name: string;
  description: string;
  type: 'product' | 'service';
  imageUrl: string;
  unit: string;
  price: number | null;
  currency: string;
}

export interface PublicDirectoryBranch {
  id: string;
  name: string;
  code: string;
  latitude: number | null;
  longitude: number | null;
  address: string;
  phoneDisplay: string;
  whatsappUrl: string;
  googleMapsUrl: string;
}

export interface PublicDirectoryCoordinates {
  latitude: number;
  longitude: number;
}

export interface PublicDirectoryActivity {
  id: string;
  name: string;
  slug: string;
  category: string;
  activityClassificationType: 'activity' | 'profession';
  activitySpecialty: string;
  description: string;
  governorate: string;
  markaz: string;
  village: string;
  logoUrl: string;
  coverUrl: string;
  isVerified: boolean;
  isFeatured: boolean;
  isOfficialShowcase: boolean;
  publicPhone: string;
  additionalContactPhones: string[];
  whatsappUrl: string;
  address: string;
  mapsUrl: string;
  branches: PublicDirectoryBranch[];
  selectedBranchId: string;
  items: PublicDirectoryItem[];
}

export function buildPublicActivityShareUrl(
  baseUrl: string,
  activity: Pick<PublicDirectoryActivity, 'id' | 'slug'>,
): string {
  const url = new URL(baseUrl);
  url.searchParams.set('activity', activity.slug || activity.id);
  return url.toString();
}

export function buildPublicBranchShareUrl(
  baseUrl: string,
  activity: Pick<PublicDirectoryActivity, 'id' | 'slug'>,
  branch: Pick<PublicDirectoryBranch, 'id'>,
): string {
  const url = new URL(buildPublicActivityShareUrl(baseUrl, activity));
  url.searchParams.set('branch_id', branch.id);
  return url.toString();
}

type Row = Record<string, any>;

/**
 * Normalizes Arabic and mixed-script text for consistent public-directory search.
 * This is a display/search transformation only; stored source data is never modified.
 */
export function normalizePublicDirectorySearchText(value: string): string {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/[٠-٩۰-۹]/g, (digit) => {
      const code = digit.charCodeAt(0);
      return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
    })
    .toLocaleLowerCase('ar')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPublicDirectorySearchText(activity: PublicDirectoryActivity): string {
  return normalizePublicDirectorySearchText([
    activity.name,
    activity.category,
    activity.activitySpecialty,
    activity.description,
    activity.governorate,
    activity.markaz,
    activity.village,
    ...activity.branches.flatMap((branch) => [branch.name, branch.code]),
    ...activity.items.flatMap((item) => [
      item.name,
      item.description,
      item.unit,
      item.type === 'service' ? 'خدمة خدمات' : 'منتج منتجات',
    ]),
  ].filter(Boolean).join(' '));
}

/** Match every normalized query token against an already-normalized corpus. */
export function matchesNormalizedPublicDirectorySearchText(searchText: string, normalizedQuery: string): boolean {
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (!tokens.length) return true;
  return tokens.every((token) => searchText.includes(token));
}

/** Match every normalized query token, regardless of word order. */
export function matchesPublicDirectorySearch(activity: PublicDirectoryActivity, query: string): boolean {
  return matchesNormalizedPublicDirectorySearchText(
    buildPublicDirectorySearchText(activity),
    normalizePublicDirectorySearchText(query),
  );
}

const asRow = (value: unknown): Row =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};

const asText = (value: unknown, limit = 1200): string =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, limit) : '';

const asCoordinate = (value: unknown, min: number, max: number): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const coordinate = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(coordinate) && coordinate >= min && coordinate <= max ? coordinate : null;
};

export function getPublicActivityDistanceKm(
  activity: PublicDirectoryActivity,
  origin: PublicDirectoryCoordinates,
): number | null {
  const originLatitude = asCoordinate(origin.latitude, -90, 90);
  const originLongitude = asCoordinate(origin.longitude, -180, 180);
  if (originLatitude === null || originLongitude === null) return null;

  const radians = (degrees: number) => degrees * Math.PI / 180;
  let nearest = Number.POSITIVE_INFINITY;
  for (const branch of activity.branches) {
    const latitude = asCoordinate(branch.latitude, -90, 90);
    const longitude = asCoordinate(branch.longitude, -180, 180);
    if (latitude === null || longitude === null) continue;
    const deltaLatitude = radians(latitude - originLatitude);
    const deltaLongitude = radians(longitude - originLongitude);
    const rawA = Math.sin(deltaLatitude / 2) ** 2 +
      Math.cos(radians(originLatitude)) * Math.cos(radians(latitude)) *
      Math.sin(deltaLongitude / 2) ** 2;
    const a = Math.min(1, Math.max(0, rawA));
    const distance = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (distance < nearest) nearest = distance;
  }
  return Number.isFinite(nearest) ? nearest : null;
}

export function sortPublicDirectoryByDistance(
  activities: PublicDirectoryActivity[],
  origin: PublicDirectoryCoordinates,
): PublicDirectoryActivity[] {
  return activities
    .map((activity) => ({ activity, distance: getPublicActivityDistanceKm(activity, origin) }))
    .filter((entry): entry is { activity: PublicDirectoryActivity; distance: number } => entry.distance !== null)
    .sort((a, b) => a.distance - b.distance || a.activity.name.localeCompare(b.activity.name, 'ar'))
    .map((entry) => entry.activity);
}

const safeHttps = (value: unknown): string => {
  const candidate = asText(value, 1500);
  if (!candidate) return '';
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      ? url.toString()
      : '';
  } catch {
    return '';
  }
};

const safeWhatsAppUrl = (value: unknown): string => {
  const candidate = safeHttps(value);
  if (!candidate) return '';
  try {
    const url = new URL(candidate);
    return ['wa.me', 'www.whatsapp.com', 'api.whatsapp.com', 'web.whatsapp.com'].includes(url.hostname.toLowerCase())
      ? url.toString()
      : '';
  } catch {
    return '';
  }
};

const safePublicPhone = (value: unknown): string => {
  const candidate = asText(value, 40);
  const normalized = candidate.replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
  const digits = normalized.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15 ? candidate : '';
};

const safeGoogleMapsUrl = (value: unknown): string => {
  const candidate = safeHttps(value);
  if (!candidate) return '';
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const allowedHosts = ['google.com', 'www.google.com', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl'];
    if (!allowedHosts.includes(host)) return '';
    if ((host === 'google.com' || host === 'www.google.com') && !url.pathname.startsWith('/maps')) return '';
    if (host === 'goo.gl' && !url.pathname.startsWith('/maps')) return '';
    return url.toString();
  } catch {
    return '';
  }
};

const findCurrentPrice = (itemId: string, branchId: string, prices: unknown[], nowMs: number): Row | null => {
  const candidates = prices.map(asRow).filter((price) => {
    if (asText(price.catalog_item_id) !== itemId) return false;

    // The Edge Function has already filtered active/effective prices and returns
    // only catalog_item_id, branch_id, currency and unit_price. If extra fields
    // are present, validate them again rather than trusting stale client data.
    if (price.status != null && asText(price.status).toUpperCase() !== 'ACTIVE') return false;
    if (price.branch_id != null && asText(price.branch_id) !== branchId) return false;

    const hasStart = price.effective_from !== null && price.effective_from !== undefined && String(price.effective_from).trim() !== '';
    const start = hasStart ? Date.parse(String(price.effective_from)) : Number.NEGATIVE_INFINITY;
    const hasEnd = price.effective_to !== null && price.effective_to !== undefined && String(price.effective_to).trim() !== '';
    const end = hasEnd ? Date.parse(String(price.effective_to)) : Number.POSITIVE_INFINITY;

    return (!hasStart || (Number.isFinite(start) && start <= nowMs)) &&
      (!hasEnd || (Number.isFinite(end) && end >= nowMs));
  });

  // The server returns rows ordered by descending price version. Keep that order
  // while preferring an exact selected-branch price over a business-wide price.
  candidates.sort((a, b) =>
    Number(asText(b.branch_id) === branchId) - Number(asText(a.branch_id) === branchId)
  );
  return candidates[0] || null;
};

/**
 * Converts the whitelisted response from public-catalog-directory into a
 * read-only projection. It never reads local seed data or browser storage.
 */
export function mapPublicDirectoryPayload(payload: unknown, now: Date = new Date()): PublicDirectoryActivity[] {
  const root = asRow(payload);
  if (root.accessMode !== 'PUBLIC_DIRECTORY_READ_ONLY' || !Array.isArray(root.businesses)) {
    throw new Error('PUBLIC_DIRECTORY_RESPONSE_INVALID');
  }

  const nowMs = now.getTime();
  const result: PublicDirectoryActivity[] = [];
  for (const value of root.businesses) {
    const business = asRow(value);
    const isOfficialShowcase = business.isOfficialShowcase === true;
    const isOwnerPublished = business.publicEnabled === true && business.catalogPublished === true;
    if (asText(business.status).toUpperCase() !== 'ACTIVE' || (!isOwnerPublished && !isOfficialShowcase)) continue;

    const profile = asRow(business.profile);
    const provider = asRow(business.provider);
    const branchRows = Array.isArray(business.branches) ? business.branches.map(asRow) : [];
    const selectedBranchId = asText(business.selectedBranchId) || asText(branchRows[0]?.id);
    const contactConsented = profile.public_contact_enabled === true &&
      profile.public_contact_consent_audit_verified === true;
    const rawItems = isOwnerPublished && business.operationallyAvailable !== false && Array.isArray(business.items) ? business.items.map(asRow) : [];
    const rawPrices = Array.isArray(business.prices) ? business.prices : [];

    const items: PublicDirectoryItem[] = rawItems.flatMap((item): PublicDirectoryItem[] => {
      if (asText(item.status).toUpperCase() !== 'ACTIVE') return [];
      const metadata = asRow(item.metadata);
      const visibility = asRow(metadata.catalog_public);
      if (visibility.is_available !== true) return [];

      const itemId = asText(item.id);
      if (!itemId) return [];
      const showPrice = visibility.show_price === true;
      const priceRow = showPrice ? findCurrentPrice(itemId, selectedBranchId, rawPrices, nowMs) : null;
      const amount = priceRow ? Number(priceRow.unit_price) : Number.NaN;
      const price = Number.isFinite(amount) && amount >= 0 ? amount : null;
      const itemType = asText(item.item_type).toUpperCase();

      return [{
        id: itemId,
        name: asText(item.name_ar) || asText(item.name_en) || 'عنصر كتالوج',
        description: asText(item.description),
        type: itemType === 'SERVICE' ? 'service' : 'product',
        imageUrl: safeHttps(visibility.image_url),
        unit: asText(visibility.unit, 40),
        price,
        currency: priceRow ? (asText(priceRow.currency, 12) || 'EGP') : 'EGP',
      }];
    });

    const branches = branchRows.flatMap((branch): PublicDirectoryBranch[] => {
      const id = asText(branch.id);
      if (!id) return [];
      return [{
        id,
        name: asText(branch.name, 160),
        code: asText(branch.code, 80),
        latitude: contactConsented ? asCoordinate(branch.latitude, -90, 90) : null,
        longitude: contactConsented ? asCoordinate(branch.longitude, -180, 180) : null,
        address: contactConsented ? asText(branch.address, 500) : '',
        phoneDisplay: contactConsented ? asText(branch.phoneDisplay, 40) : '',
        whatsappUrl: contactConsented ? safeWhatsAppUrl(branch.whatsappUrl) : '',
        googleMapsUrl: contactConsented ? safeGoogleMapsUrl(branch.googleMapsUrl) : '',
      }];
    });

    result.push({
      id: asText(business.id),
      name: asText(business.name) || asText(provider.name_ar) || 'نشاط',
      slug: asText(business.slug) || asText(provider.slug) || asText(business.code),
      category: asText(business.category) || asText(profile.category) || 'خدمات',
      activityClassificationType: asText(business.activityClassificationType).toLowerCase() === 'profession' ? 'profession' : 'activity',
      activitySpecialty: asText(business.activitySpecialty, 180),
      description: asText(profile.bio) || asText(provider.description),
      governorate: asText(profile.governorate, 100),
      markaz: asText(profile.markaz, 100),
      village: asText(profile.village, 100),
      logoUrl: safeHttps(profile.logoUrl),
      coverUrl: safeHttps(profile.coverUrl),
      isVerified: provider.verified === true,
      isFeatured: provider.featured === true,
      isOfficialShowcase,
      publicPhone: contactConsented ? asText(profile.phoneDisplay, 40) : '',
      additionalContactPhones: contactConsented && Array.isArray(profile.additionalContactPhones)
        ? Array.from(new Set(profile.additionalContactPhones.map(safePublicPhone).filter(Boolean))).slice(0, 10)
        : [],
      whatsappUrl: contactConsented ? safeWhatsAppUrl(profile.whatsappUrl) : '',
      address: contactConsented ? asText(profile.address, 500) : '',
      mapsUrl: contactConsented ? safeGoogleMapsUrl(profile.google_maps_url) : '',
      branches,
      selectedBranchId: asText(business.selectedBranchId, 128),
      items,
    });
  }
  return result;
}

export function isPublicDirectoryLaunchEnabledForConfig(config: {
  launchEnabled?: string;
  corsVerified?: string;
}): boolean {
  // Two independent explicit switches are required. The second is set only after
  // the currently deployed Edge Function has passed the canonical-origin CORS test.
  return config.launchEnabled === 'true' && config.corsVerified === 'true';
}

const runtimeEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
export const isPublicDirectoryLaunchEnabled = isPublicDirectoryLaunchEnabledForConfig({
  launchEnabled: runtimeEnv.VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED,
  corsVerified: runtimeEnv.VITE_PUBLIC_DIRECTORY_CORS_VERIFIED,
});
export const PUBLIC_DIRECTORY_FUNCTION_URL =
  'https://moyhiluyhjsujhwlyeuu.supabase.co/functions/v1/public-catalog-directory';

/**
 * The public directory Edge Function has verify_jwt=false and independently
 * enforces its read-only publication and consent rules on the server.
 * A publishable key may be sent when configured, but the public GET endpoint
 * does not require a caller credential. Never send a service-role key or JWT.
 */
export function buildPublicDirectoryRequestHeaders(publishableKey?: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const key = asText(publishableKey, 500);
  if (key) headers.apikey = key;
  return headers;
}

export interface PublicDirectoryRequestOptions {
  slug?: string;
  branchId?: string;
}

export async function fetchPublicDirectory(options: PublicDirectoryRequestOptions = {}): Promise<PublicDirectoryActivity[]> {
  if (!isPublicDirectoryLaunchEnabled) return [];

  const url = new URL(PUBLIC_DIRECTORY_FUNCTION_URL);
  if (options.slug) url.searchParams.set('slugs', options.slug.slice(0, 140));
  if (options.branchId) url.searchParams.set('branch_id', options.branchId.slice(0, 128));

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: buildPublicDirectoryRequestHeaders(runtimeEnv.VITE_SUPABASE_ANON_KEY),
    cache: 'no-store',
    credentials: 'omit',
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('PUBLIC_DIRECTORY_RESPONSE_INVALID');
  }
  if (!response.ok) throw new Error('PUBLIC_DIRECTORY_REQUEST_FAILED');
  return mapPublicDirectoryPayload(payload);
}
