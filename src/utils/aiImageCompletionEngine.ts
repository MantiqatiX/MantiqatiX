import { Business, FunctionalGroupId, Product } from '../types';
import { publicAssetUrl } from './publicAssetUrl';
import {
  BROKEN_IMAGE_REPLACEMENTS_MAP,
  SECTOR_DEFAULT_IMAGES,
  getSectorDefaultCover,
  getSectorDefaultLogo,
  getSectorDefaultProductImage,
} from '../data/imageAssets';

export interface AiGeneratedLocalAsset {
  id: string;
  titleAr: string;
  sectorId: FunctionalGroupId;
  keywordsAr: string[];
  url: string;
}

/**
 * Local High-Resolution AI-Generated Assets saved in /public/assets/ai-generated/
 */
export const AI_GENERATED_LOCAL_ASSETS: AiGeneratedLocalAsset[] = [
  {
    id: 'ai_asset_vitamins_zinc',
    titleAr: 'مكملات غذائية وفيتامينات وزنك ومغنيسيوم (توليد ذكاء اصطناعي)',
    sectorId: 'healthcare',
    keywordsAr: ['فيتامين', 'زنك', 'مكمل', 'مغنيسيوم', 'مناعة', 'فوار', 'أوميجا', 'صيدلية', 'دواء'],
    url: 'publicAssetUrl('/assets/ai-generated/vitamins_zinc_supplement_1794273527497.jpg')',
  },
  {
    id: 'ai_asset_appliance_repair',
    titleAr: 'صيانة ثلاجات وغسالات وأجهزة منزلية ديجيتال (توليد ذكاء اصطناعي)',
    sectorId: 'crafts_maintenance',
    keywordsAr: ['ثلاجة', 'ثلاجات', 'ديب فريزر', 'غسالة', 'غسالات', 'نوفروست', 'أجهزة منزلية', 'صيانة'],
    url: 'publicAssetUrl('/assets/ai-generated/appliance_refrigerator_repair_1794273527726.jpg')',
  },
  {
    id: 'ai_asset_cloud_pos',
    titleAr: 'نظام كاشير ونقاط بيع سحابي POS للمطاعم والمحلات (توليد ذكاء اصطناعي)',
    sectorId: 'technology_software',
    keywordsAr: ['كاشير', 'نقاط بيع', 'pos', 'سحابي', 'فواتير', 'باركود', 'محاسبة', 'سيستم'],
    url: 'publicAssetUrl('/assets/ai-generated/cloud_pos_cashier_system_1794273529009.jpg')',
  },
  {
    id: 'ai_asset_cnc_mold',
    titleAr: 'تصنيع اسطمبات وقوالب حقن بلاستيك ومعادن CNC (توليد ذكاء اصطناعي)',
    sectorId: 'industrial_manufacturing',
    keywordsAr: ['اسطمبات', 'اسطمبة', 'قوالب', 'حقن بلاستيك', 'فولاذ', 'cnc', 'خراطة', 'فريزة'],
    url: 'publicAssetUrl('/assets/ai-generated/cnc_steel_mold_manufacturing_1794273530742.jpg')',
  },
  {
    id: 'ai_asset_laser_sheets',
    titleAr: 'قص وتشكيل ألواح صاج واستانلس ستيل بالليزر CNC (توليد ذكاء اصطناعي)',
    sectorId: 'industrial_manufacturing',
    keywordsAr: ['ليزر', 'صاج', 'استانلس', 'ستيل', 'ثنايات', 'ألواح', 'تقطيع معادن', 'معدنية'],
    url: 'publicAssetUrl('/assets/ai-generated/laser_cut_stainless_sheets_1794273531208.jpg')',
  },
];

const LEGACY_PLACEHOLDER_SET = new Set([
  '',
  'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&auto=format&fit=crop&q=80',
]);

/**
 * Checks whether an image URL is empty, missing, a legacy generic placeholder, or a known broken 404 URL.
 */
export function isMissingOrBrokenImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean) return true;
  if (LEGACY_PLACEHOLDER_SET.has(clean)) return true;
  if (clean in BROKEN_IMAGE_REPLACEMENTS_MAP) return true;
  if (clean.includes('undefined') || clean.includes('null') || clean === 'https://images.unsplash.com/...') {
    return true;
  }
  return false;
}

/**
 * Deterministic numeric hash from any string (ID or Arabic title).
 */
export function computeDeterministicHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Generates an instant high-DPI AI-styled SVG Data URI poster tailored to the business or product title and sector.
 * Useful as an instant zero-latency fallback (`onError`) or when generating bespoke branded graphics offline.
 */
export function generateAiSmartSvgDataUri(params: {
  title: string;
  subtitle?: string;
  sectorId?: FunctionalGroupId | string;
  kind?: 'logo' | 'cover' | 'product';
}): string {
  const sectorKey =
    params.sectorId && params.sectorId in SECTOR_DEFAULT_IMAGES
      ? (params.sectorId as FunctionalGroupId)
      : 'services';
  const pack = SECTOR_DEFAULT_IMAGES[sectorKey];
  const safeTitle = (params.title || pack.sectorName)
    .replace(/[<>&"']/g, '')
    .slice(0, 44);
  const safeSub = (params.subtitle || `${pack.sectorName} • MantiqatiX AI`)
    .replace(/[<>&"']/g, '')
    .slice(0, 52);

  const width = params.kind === 'cover' ? 1200 : params.kind === 'logo' ? 400 : 800;
  const height = params.kind === 'cover' ? 500 : params.kind === 'logo' ? 400 : 600;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f172a" />
        <stop offset="50%" stop-color="#1e1b4b" />
        <stop offset="100%" stop-color="#064e3b" />
      </linearGradient>
      <radialGradient id="glow" cx="75%" cy="25%" r="60%">
        <stop offset="0%" stop-color="#10b981" stop-opacity="0.35" />
        <stop offset="100%" stop-color="#6366f1" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)" />
    <rect width="100%" height="100%" fill="url(#glow)" />
    <circle cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.36)}" r="${Math.round(Math.min(width, height) * 0.16)}" fill="#10b981" fill-opacity="0.18" stroke="#34d399" stroke-width="2" />
    <text x="50%" y="40%" text-anchor="middle" dominant-baseline="middle" font-size="${Math.round(Math.min(width, height) * 0.14)}">${pack.emoji}</text>
    <text x="50%" y="66%" text-anchor="middle" fill="#ffffff" font-family="Cairo, Tajawal, sans-serif" font-weight="800" font-size="${Math.round(Math.min(width, height) * 0.055)}">${safeTitle}</text>
    <text x="50%" y="78%" text-anchor="middle" fill="#6ee7b7" font-family="Cairo, Tajawal, sans-serif" font-weight="700" font-size="${Math.round(Math.min(width, height) * 0.036)}">${safeSub}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Matches a product's Arabic name, category, and description against AI-generated local assets
 * and the 180 sector-curated images so any product without an image (or with a broken URL)
 * gets the best AI-completed image.
 */
export function selectBestAiCompletedImageForProduct(
  product: {
    id?: string;
    name: string;
    category?: string;
    description?: string;
    imageUrl?: string | null;
  },
  sectorId?: FunctionalGroupId | string | null,
  forceCompleteEvenIfValid: boolean = false
): {
  imageUrl: string;
  wasCompletedByAi: boolean;
  sourceLabelAr: string;
} {
  const raw = (product.imageUrl || '').trim();

  // Direct replacement for known broken URLs
  if (raw && raw in BROKEN_IMAGE_REPLACEMENTS_MAP) {
    return {
      imageUrl: BROKEN_IMAGE_REPLACEMENTS_MAP[raw],
      wasCompletedByAi: true,
      sourceLabelAr: 'تم استكمال الصورة بالذكاء الاصطناعي (استبدال رابط معطل)',
    };
  }

  // Keep valid custom image unless missing/broken or forced
  if (!forceCompleteEvenIfValid && !isMissingOrBrokenImageUrl(raw)) {
    return {
      imageUrl: raw,
      wasCompletedByAi: false,
      sourceLabelAr: 'صورة المنتج المعتمدة الحالية',
    };
  }

  const combinedText = `${product.name || ''} ${product.category || ''} ${product.description || ''}`.toLowerCase();

  // 1. Check keyword match against our local AI-generated studio assets first
  for (const aiAsset of AI_GENERATED_LOCAL_ASSETS) {
    if (aiAsset.keywordsAr.some((kw) => combinedText.includes(kw.toLowerCase()))) {
      return {
        imageUrl: aiAsset.url,
        wasCompletedByAi: true,
        sourceLabelAr: aiAsset.titleAr,
      };
    }
  }

  // 2. Match against the 15-sector curated defaultProducts titles by keyword overlap
  const sectorKey =
    sectorId && sectorId in SECTOR_DEFAULT_IMAGES
      ? (sectorId as FunctionalGroupId)
      : 'services';
  const pack = SECTOR_DEFAULT_IMAGES[sectorKey];

  let bestScore = -1;
  let bestUrl = '';
  let bestTitle = '';

  const words = combinedText.split(/\s+/).filter((w) => w.length >= 3);
  for (const cand of pack.defaultProducts) {
    let score = 0;
    const candTitle = cand.title.toLowerCase();
    for (const w of words) {
      if (candTitle.includes(w)) score += 2;
    }
    if (score > bestScore && score > 0) {
      bestScore = score;
      bestUrl = cand.url;
      bestTitle = cand.title;
    }
  }

  if (bestUrl) {
    return {
      imageUrl: bestUrl,
      wasCompletedByAi: true,
      sourceLabelAr: `تطابق ذكي بالذكاء الاصطناعي: ${bestTitle}`,
    };
  }

  // 3. Deterministic variant selection from the sector's 6 product images
  const variantIdx = computeDeterministicHash(`${product.id || ''}_${product.name || ''}`);
  const fallbackUrl = getSectorDefaultProductImage(sectorKey, variantIdx);
  return {
    imageUrl: fallbackUrl,
    wasCompletedByAi: true,
    sourceLabelAr: `استكمال ذكي لقطاع ${pack.sectorName}`,
  };
}

/**
 * Ensures a business has complete, valid, and distinct logoUrl and coverUrl.
 */
export function selectBestAiCompletedImagesForBusiness(
  business: {
    id?: string;
    name: string;
    category?: string;
    functionalGroupId?: FunctionalGroupId;
    logoUrl?: string | null;
    coverUrl?: string | null;
  },
  indexHint: number = 0
): {
  logoUrl: string;
  coverUrl: string;
  wasLogoCompleted: boolean;
  wasCoverCompleted: boolean;
} {
  const sectorKey =
    business.functionalGroupId && business.functionalGroupId in SECTOR_DEFAULT_IMAGES
      ? business.functionalGroupId
      : 'services';
  const hash = computeDeterministicHash(`${business.id || ''}_${business.name || ''}`) + indexHint;

  const rawLogo = (business.logoUrl || '').trim();
  const rawCover = (business.coverUrl || '').trim();

  let logoUrl = rawLogo;
  let wasLogoCompleted = false;
  if (rawLogo && rawLogo in BROKEN_IMAGE_REPLACEMENTS_MAP) {
    logoUrl = BROKEN_IMAGE_REPLACEMENTS_MAP[rawLogo];
    wasLogoCompleted = true;
  } else if (isMissingOrBrokenImageUrl(rawLogo)) {
    logoUrl = getSectorDefaultLogo(sectorKey, hash);
    wasLogoCompleted = true;
  }

  let coverUrl = rawCover;
  let wasCoverCompleted = false;
  if (rawCover && rawCover in BROKEN_IMAGE_REPLACEMENTS_MAP) {
    coverUrl = BROKEN_IMAGE_REPLACEMENTS_MAP[rawCover];
    wasCoverCompleted = true;
  } else if (isMissingOrBrokenImageUrl(rawCover)) {
    coverUrl = getSectorDefaultCover(sectorKey, hash);
    wasCoverCompleted = true;
  }

  return {
    logoUrl,
    coverUrl,
    wasLogoCompleted,
    wasCoverCompleted,
  };
}

/**
 * Scans all businesses and products, automatically completing any missing, empty, or broken images
 * using AI-generated local assets and sector-intelligent visual matching.
 * Also diversifies identical default covers across businesses in the same sector so each business stands out.
 */
export function completeAllMissingImagesWithAi(
  businesses: Business[],
  products: Product[],
  options?: { diversifySectorCovers?: boolean }
): {
  businesses: Business[];
  products: Product[];
  completedBusinessesCount: number;
  completedProductsCount: number;
  totalVerifiedBusinesses: number;
  totalVerifiedProducts: number;
  reportAr: string;
} {
  let completedBusinessesCount = 0;
  let completedProductsCount = 0;

  const sectorCoverCounters: Record<string, number> = {};

  const updatedBusinesses = businesses.map((biz, idx) => {
    const sectorKey = biz.functionalGroupId || 'services';
    const sectorCount = sectorCoverCounters[sectorKey] || 0;
    sectorCoverCounters[sectorKey] = sectorCount + 1;

    const res = selectBestAiCompletedImagesForBusiness(biz, sectorCount + idx);
    let finalCover = res.coverUrl;
    let coverChanged = res.wasCoverCompleted;

    // If multiple businesses in the same sector share the exact first default cover, diversify them across the 3 sector covers
    const pack = SECTOR_DEFAULT_IMAGES[sectorKey as FunctionalGroupId];
    if (
      options?.diversifySectorCovers !== false &&
      pack &&
      finalCover === pack.coverUrl &&
      sectorCount > 0
    ) {
      finalCover = getSectorDefaultCover(sectorKey, sectorCount);
      if (finalCover !== biz.coverUrl) {
        coverChanged = true;
      }
    }

    if (res.wasLogoCompleted || coverChanged) {
      completedBusinessesCount++;
    }

    return {
      ...biz,
      logoUrl: res.logoUrl,
      coverUrl: finalCover,
    };
  });

  const bizMap = new Map<string, Business>();
  updatedBusinesses.forEach((b) => bizMap.set(b.id, b));

  const updatedProducts = products.map((prod) => {
    const owner = bizMap.get(prod.businessId);
    const res = selectBestAiCompletedImageForProduct(prod, owner?.functionalGroupId);
    if (res.wasCompletedByAi || res.imageUrl !== prod.imageUrl) {
      completedProductsCount++;
    }
    return {
      ...prod,
      imageUrl: res.imageUrl,
    };
  });

  return {
    businesses: updatedBusinesses,
    products: updatedProducts,
    completedBusinessesCount,
    completedProductsCount,
    totalVerifiedBusinesses: updatedBusinesses.length,
    totalVerifiedProducts: updatedProducts.length,
    reportAr: `تم فحص واستكمال الصور بالذكاء الاصطناعي بنجاح: ${updatedBusinesses.length} نشاطاً تجارياً (تحديث ${completedBusinessesCount}) و ${updatedProducts.length} منتجاً وخدمة (تحديث ${completedProductsCount}) — نسبة اكتمال الصور 100% ✓`,
  };
}
