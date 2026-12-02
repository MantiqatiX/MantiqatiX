import type { Business, FunctionalGroupId, Product } from '../types';
import { DEFAULT_BUSINESS_COVER_URL, DEFAULT_BUSINESS_LOGO_URL } from '../utils/rules';
import { isDemoSupabaseRuntime, isSupabaseConfigured, supabase, supabaseAnonKey, supabasePublicApiUrl } from './supabaseClient';

export type PublicDirectorySnapshot = {
  businesses: Business[];
  products: Product[];
  accessMode: 'PUBLIC_DIRECTORY_READ_ONLY';
  pagination: { pageSize: number; hasMore: boolean; nextCursor: string | null };
};

const GROUP_BY_CODE: Record<string, FunctionalGroupId> = {
  medical_health: 'healthcare',
  food_grocery: 'dining',
  fashion_beauty: 'retail',
  home_maintenance: 'crafts_maintenance',
  construction_decor: 'crafts_maintenance',
  auto_transport: 'transport_logistics',
  real_estate: 'real_estate',
  education_training: 'education_training',
  technology_communications: 'technology_software',
  professional_services: 'legal_financial',
  marketing_media: 'services',
  trade_ecommerce: 'retail',
  agriculture_animals: 'agriculture_livestock',
  sports_fitness: 'sports_fitness',
  tourism_events: 'tourism_hotels',
  finance_insurance: 'legal_financial',
  industry_workshops: 'industrial_manufacturing',
  public_community: 'services',
};

const safeHttps = (value: unknown): string => {
  const candidate = String(value || '').trim();
  if (candidate.length > 1500) return '';
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      ? url.toString()
      : '';
  } catch {
    return '';
  }
};

const safeAllowedHostUrl = (value: unknown, allowedHosts: string[]): string => {
  const candidate = String(value || '').trim();
  if (!candidate || candidate.length > 1200) return '';
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' &&
      allowedHosts.includes(url.hostname.toLowerCase()) &&
      !url.username && !url.password && !url.port
      ? url.toString()
      : '';
  } catch {
    return '';
  }
};

const inferGroup = (code: string, category: string): FunctionalGroupId => {
  const normalized = code.trim().toLowerCase();
  if (GROUP_BY_CODE[normalized]) return GROUP_BY_CODE[normalized];
  const value = category.toLowerCase();
  if (/صيدل|طب|طبيب|عياد|مستشفى|health|medical|clinic|doctor/.test(value)) return 'healthcare';
  if (/مطعم|قهوة|كافيه|أغذية|food|restaurant|coffee|cafe/.test(value)) return 'dining';
  if (/ملابس|أزياء|متجر|تجارة|fashion|retail|store/.test(value)) return 'retail';
  if (/عقار|عقارات|real estate|property/.test(value)) return 'real_estate';
  if (/تعليم|تدريب|education|school/.test(value)) return 'education_training';
  if (/سيارة|نقل|شحن|لوجست|auto|transport|logistic/.test(value)) return 'transport_logistics';
  if (/صيانة|تشطيب|ديكور|نجارة|maintenance|construction/.test(value)) return 'crafts_maintenance';
  if (/رياضة|لياقة|fitness|sport/.test(value)) return 'sports_fitness';
  if (/سياحة|فندق|رحلات|tourism|hotel|travel/.test(value)) return 'tourism_hotels';
  if (/زراعة|حيوان|agriculture|animal/.test(value)) return 'agriculture_livestock';
  if (/برمجة|تقنية|تكنولوجيا|software|technology/.test(value)) return 'technology_software';
  if (/محام|محاسب|قانون|مال|تمويل|legal|finance|account/.test(value)) return 'legal_financial';
  if (/مصنع|صناعة|ورشة|industry|manufactur/.test(value)) return 'industrial_manufacturing';
  return 'services';
};

const mapPublicBusiness = (raw: any): Business | null => {
  if (!raw || typeof raw !== 'object' || String(raw.status || '').toUpperCase() !== 'ACTIVE') return null;
  if (raw.publicEnabled !== true || raw.catalogPublished !== true) return null;

  const profile = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  const provider = raw.provider && typeof raw.provider === 'object' ? raw.provider : {};
  const branches = Array.isArray(raw.branches) ? raw.branches : [];
  const branch = branches.find((entry: any) => String(entry.id) === String(raw.selectedBranchId)) || branches[0] || {};
  const publicContactEnabled = profile.public_contact_enabled === true &&
    profile.public_contact_consent_audit_verified === true;
  const category = String(profile.category || raw.category || provider.kind || 'خدمات');
  const name = String(raw.name || provider.name || 'نشاط تجاري');
  const activityGroupCode = String(raw.activityGroupCode || '');
  const whatsappNumber = publicContactEnabled ? String(profile.whatsappNumber || profile.whatsappPhone || '') : '';
  const publicPhone = publicContactEnabled ? String(profile.phoneDisplay || profile.whatsappNumber || '') : '';
  const mapsUrl = publicContactEnabled ? safeHttps(profile.google_maps_url) : '';
  const facebookUrl = safeAllowedHostUrl(profile.facebookUrl, ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com', 'fb.me']);
  const instagramUrl = safeAllowedHostUrl(profile.instagramUrl, ['instagram.com', 'www.instagram.com', 'instagr.am', 'www.instagr.am']);
  const tiktokUrl = safeAllowedHostUrl(profile.tiktokUrl, ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com']);
  const websiteUrl = '';
  const socialLinks = Object.assign([], {
    facebook: facebookUrl,
    instagram: instagramUrl,
    website: websiteUrl,
  }) as Business['socialLinks'];

  return {
    id: String(raw.id),
    name,
    slug: String(raw.slug || provider.slug || raw.code || raw.id),
    category,
    functionalGroupId: inferGroup(activityGroupCode, category),
    logoUrl: safeHttps(profile.logoUrl) || DEFAULT_BUSINESS_LOGO_URL,
    coverUrl: safeHttps(profile.coverUrl) || DEFAULT_BUSINESS_COVER_URL,
    bio: String(profile.bio || provider.description || ''),
    ownerWhatsApp: whatsappNumber,
    phone: publicPhone,
    address: publicContactEnabled ? String(profile.address || '') : '',
    country: 'مصر',
    countryCode: 'EG',
    governorate: String(profile.governorate || ''),
    markaz: String(profile.markaz || ''),
    village: String(profile.village || ''),
    googleMapsUrl: mapsUrl,
    workingHours: String(profile.workingHours || ''),
    isVerified: provider.verified === true,
    verificationStatus: provider.verified === true ? 'verified' : 'unverified',
    maxProductsLimit: 150,
    createdAt: new Date().toISOString(),
    registrationDate: new Date().toISOString().slice(0, 10),
    paymentDueDay: 0,
    paymentDueDate: '',
    commissionPerOrder: 0,
    totalOrdersCount: 0,
    paymentStatus: 'pending',
    overdueDaysCount: 0,
    isFrozen: raw.operationalStatus === 'FROZEN',
    paymentConfirmedByAdmin: false,
    socialLinks,
    customLinks: [],
    messagingPrivacy: {
      enabled: false,
      privacyMode: 'disabled',
      allowedGovernorates: [],
      allowedMarkazList: [],
      hidePhoneNumberInMessages: true,
      allowWhatsAppForward: false,
    },
    adminApprovedPhone: publicContactEnabled,
    publicContactEnabled,
    isPublicReadOnly: true,
    publicCatalogPublished: true,
    businessCode: String(raw.code || ''),
    branchId: String(raw.selectedBranchId || branch.id || ''),
  } as Business;
};

const mapPublicProducts = (businessId: string, branchId: string, rawItems: any[], rawPrices: any[]): Product[] => {
  const now = Date.now();
  return rawItems.flatMap((item: any) => {
    if (!item || String(item.status || '').toUpperCase() !== 'ACTIVE') return [];
    const metadata = item.metadata?.catalog_public && typeof item.metadata.catalog_public === 'object'
      ? item.metadata.catalog_public
      : {};
    // Never display an item unless its public availability and price permissions are explicit.
    if (metadata.is_available !== true || metadata.show_price !== true) return [];

    const priceCandidates = rawPrices.filter((price: any) =>
      String(price.catalog_item_id || '') === String(item.id) &&
      String(price.status || 'ACTIVE').toUpperCase() === 'ACTIVE' &&
      (!price.branch_id || String(price.branch_id) === branchId)
    ).filter((price: any) => {
      const start = price.effective_from ? Date.parse(price.effective_from) : 0;
      const end = price.effective_to ? Date.parse(price.effective_to) : Infinity;
      return start <= now && end >= now;
    });
    priceCandidates.sort((a: any, b: any) =>
      Number(String(b.branch_id || '') === branchId) - Number(String(a.branch_id || '') === branchId) ||
      Number(b.version || 0) - Number(a.version || 0)
    );
    const price = priceCandidates[0];
    if (!price || !Number.isFinite(Number(price.unit_price)) || Number(price.unit_price) < 0) return [];

    const itemType = String(item.item_type || 'PRODUCT').toUpperCase();
    return [{
      id: String(item.id),
      businessId,
      name: String(item.name_ar || item.name_en || 'عنصر كتالوج'),
      category: String(metadata.category || 'عام'),
      type: itemType === 'SERVICE' ? 'service' : 'product',
      price: Number(price.unit_price),
      description: String(item.description || ''),
      imageUrl: safeHttps(metadata.image_url),
      isAvailable: true,
      unit: String(metadata.unit || ''),
      updatedAt: String(item.updated_at || ''),
    } as Product];
  });
};

export function mapPublicCatalogDirectoryPayload(payload: any): PublicDirectorySnapshot {
  if (!payload || payload.accessMode !== 'PUBLIC_DIRECTORY_READ_ONLY' || !Array.isArray(payload.businesses)) {
    throw new Error('استجابة الدليل العام غير مطابقة لعقد القراءة الآمنة.');
  }

  const businesses: Business[] = [];
  const products: Product[] = [];
  for (const raw of payload.businesses) {
    const business = mapPublicBusiness(raw);
    if (!business) continue;
    businesses.push(business);
    products.push(...mapPublicProducts(
      business.id,
      business.branchId || '',
      Array.isArray(raw.items) ? raw.items : [],
      Array.isArray(raw.prices) ? raw.prices : [],
    ));
  }
  const rawPageSize = Number(payload.pagination?.pageSize);
  const nextCursor = typeof payload.pagination?.nextCursor === 'string' && payload.pagination.nextCursor.trim()
    ? payload.pagination.nextCursor
    : null;
  const hasMore = payload.pagination?.hasMore === true && Boolean(nextCursor);
  return {
    businesses,
    products,
    accessMode: 'PUBLIC_DIRECTORY_READ_ONLY',
    pagination: {
      pageSize: Number.isInteger(rawPageSize) && rawPageSize > 0 ? rawPageSize : 20,
      hasMore,
      nextCursor: hasMore ? nextCursor : null,
    },
  };
}

/**
 * Reuses Manty's public-directory read contract. This is deliberately a GET-only
 * integration, enabled only for the isolated MantiqatiX-DEMO runtime.
 */
/**
 * Builds a query-safe URL for the read-only, keyset-paginated public directory.
 */
export function buildPublicDirectoryPageUrl(projectUrl: string, cursor?: string | null): string {
  const normalizedProjectUrl = String(projectUrl || '').trim().replace(/\/+$/, '');
  const endpoint = new URL(`${normalizedProjectUrl}/functions/v1/public-catalog-directory`);
  if (cursor) endpoint.searchParams.set('cursor', cursor);
  return endpoint.toString();
}

/**
 * Loads one page from the public directory Edge Function. The next page is
 * requested only when a user chooses "show more"; the anon key is the only
 * browser credential sent and the function remains GET-only.
 */
export async function fetchPublicCatalogDirectory(cursor?: string | null): Promise<PublicDirectorySnapshot> {
  if (!isDemoSupabaseRuntime || !isSupabaseConfigured || !supabase) {
    return {
      businesses: [],
      products: [],
      accessMode: 'PUBLIC_DIRECTORY_READ_ONLY',
      pagination: { pageSize: 20, hasMore: false, nextCursor: null },
    };
  }

  const response = await fetch(buildPublicDirectoryPageUrl(supabasePublicApiUrl, cursor), {
    method: 'GET',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
    credentials: 'omit',
  });

  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new Error('استجابة دليل الأنشطة غير قابلة للقراءة.');
  }
  if (!response.ok) {
    throw new Error(String(data?.message || data?.error || 'تعذر تحميل دليل الأنشطة المنشورة'));
  }
  if (data?.error) throw new Error(String(data.message || data.error));
  return mapPublicCatalogDirectoryPayload(data);
}
