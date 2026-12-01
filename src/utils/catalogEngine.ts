import { Product, ProductVariant } from '../types';

export const DEFAULT_MAX_PRODUCTS_LIMIT = 150;
export const CATALOG_MAX_PRICE = 100_000_000;
export const CATALOG_MAX_STOCK = 1_000_000;
export const CATALOG_LOW_STOCK_THRESHOLD = 5;

export type CatalogSortOption =
  | 'featured'
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'name_asc'
  | 'discount_desc';

export type ProductStockStatus = 'unlimited' | 'in_stock' | 'low_stock' | 'out_of_stock';

export interface CatalogQueryParams {
  searchQuery?: string;
  category?: string;
  type?: 'all' | 'product' | 'service';
  availableOnly?: boolean;
  discountedOnly?: boolean;
  featuredOnly?: boolean;
  inStockOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: CatalogSortOption | string;
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface CatalogCategorySummary {
  name: string;
  totalCount: number;
  availableCount: number;
  productsCount: number;
  servicesCount: number;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
}

export interface CatalogStatsSummary {
  businessId: string;
  totalItems: number;
  availableItems: number;
  unavailableItems: number;
  productsCount: number;
  servicesCount: number;
  discountedItemsCount: number;
  featuredItemsCount: number;
  outOfStockCount: number;
  lowStockCount: number;
  completenessPercent: number;
  categoriesCount: number;
  maxProductsLimit: number;
  remainingQuota: number;
  quotaUsagePercent: number;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
}

export interface CatalogQueryResult {
  items: Product[];
  totalFiltered: number;
  totalBusinessItems: number;
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
    nextOffset: number | null;
  };
}

export interface ProductValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: Partial<Product>;
}

export interface BulkPriceAdjustmentInput {
  mode: 'percentage' | 'fixed';
  value: number;
  applyAsDiscount?: boolean;
  productIds?: string[];
  category?: string;
}

export interface BulkPriceAdjustmentResult {
  valid: boolean;
  error?: string;
  updatedProducts: Product[];
  allProducts: Product[];
}

/**
 * Normalizes Arabic text for accent-insensitive search matching.
 */
export function normalizeArabicCatalogText(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Strips HTML tags and control characters from catalog text inputs to prevent stored XSS.
 */
export function sanitizeCatalogText(input: unknown, maxLength = 300): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/\0/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates product image URLs and strictly blocks dangerous URI schemes (javascript:, vbscript:, data:text/html, etc.).
 */
export function validateCatalogImageUrl(url: unknown): {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
} {
  if (url === undefined || url === null || String(url).trim() === '') {
    return { valid: true, normalizedUrl: '' };
  }
  const raw = String(url).trim();
  const lower = raw.toLowerCase().replace(/[\s\u0000-\u001F]+/g, '');

  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    (lower.startsWith('data:') && !/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(raw))
  ) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'رابط الصورة غير آمن أو غير مدعوم. يسمح فقط بروابط HTTPS/HTTP أو صور Base64 صالحة.',
    };
  }

  if (
    raw.startsWith('https://') ||
    raw.startsWith('http://') ||
    raw.startsWith('/') ||
    /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(raw)
  ) {
    return { valid: true, normalizedUrl: raw };
  }

  return {
    valid: false,
    normalizedUrl: '',
    error: 'صيغة رابط الصورة غير صالحة.',
  };
}

/**
 * Evaluates real-time stock status for a catalog item.
 */
export function getProductStockStatus(
  product: Pick<Product, 'isAvailable' | 'stockQuantity'>
): ProductStockStatus {
  if (product.isAvailable === false) return 'out_of_stock';
  if (product.stockQuantity === null || product.stockQuantity === undefined) {
    return 'unlimited';
  }
  const qty = Number(product.stockQuantity);
  if (!Number.isFinite(qty) || qty <= 0) return 'out_of_stock';
  if (qty <= CATALOG_LOW_STOCK_THRESHOLD) return 'low_stock';
  return 'in_stock';
}

/**
 * Determines whether a product can be ordered for a requested quantity.
 */
export function isProductOrderable(
  product: Pick<Product, 'isAvailable' | 'stockQuantity'>,
  requestedQuantity = 1
): boolean {
  if (product.isAvailable === false) return false;
  if (product.stockQuantity === null || product.stockQuantity === undefined) return true;
  const qty = Number(product.stockQuantity);
  if (!Number.isFinite(qty)) return true;
  return qty >= Math.max(1, Math.floor(requestedQuantity));
}

/**
 * Resolves the effective unit price for a product considering an optional selected variant.
 */
export function resolveEffectiveProductPrice(
  product: Pick<Product, 'price' | 'variants'>,
  selectedVariantId?: string | null
): number {
  const basePrice = Math.max(0, Number(product.price) || 0);
  if (!selectedVariantId || !Array.isArray(product.variants)) {
    return Math.round(basePrice * 100) / 100;
  }
  const variant = product.variants.find((v) => v.id === selectedVariantId);
  if (!variant) return Math.round(basePrice * 100) / 100;
  const delta = Number(variant.priceDelta) || 0;
  return Math.max(0, Math.round((basePrice + delta) * 100) / 100);
}

/**
 * Sanitizes and validates product variants list (max 15 variants per product).
 */
export function sanitizeProductVariants(rawVariants: unknown): {
  valid: boolean;
  variants: ProductVariant[];
  error?: string;
} {
  if (rawVariants === undefined || rawVariants === null) {
    return { valid: true, variants: [] };
  }
  if (!Array.isArray(rawVariants)) {
    return { valid: false, variants: [], error: 'قائمة خيارات المنتج (variants) يجب أن تكون مصفوفة.' };
  }
  const sanitized: ProductVariant[] = [];
  for (let i = 0; i < Math.min(rawVariants.length, 15); i++) {
    const v = rawVariants[i];
    if (!v || typeof v !== 'object') continue;
    const label = sanitizeCatalogText((v as any).label, 60);
    if (!label) continue;
    const priceDelta = Number((v as any).priceDelta ?? 0);
    if (!Number.isFinite(priceDelta) || Math.abs(priceDelta) > CATALOG_MAX_PRICE) {
      return { valid: false, variants: [], error: `فارق السعر للخيار "${label}" غير صالح.` };
    }
    const id =
      sanitizeCatalogText((v as any).id, 60) || `var_${i + 1}_${label.slice(0, 8)}`;
    const sku = sanitizeCatalogText((v as any).sku ?? '', 40) || undefined;
    sanitized.push({
      id,
      label,
      priceDelta: Math.round(priceDelta * 100) / 100,
      sku,
      isAvailable: (v as any).isAvailable !== false,
    });
  }
  return { valid: true, variants: sanitized };
}

/**
 * Validates and sanitizes product create/update payloads server-side.
 */
export function validateProductInput(
  raw: Record<string, any>,
  options: { isPartial?: boolean } = {}
): ProductValidationResult {
  const errors: string[] = [];
  const isPartial = Boolean(options.isPartial);

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['بيانات المنتج غير صالحة.'] };
  }

  const sanitized: Partial<Product> = {};

  if (!isPartial || raw.businessId !== undefined) {
    const bizId = sanitizeCatalogText(raw.businessId, 120);
    if (!bizId) {
      errors.push('معرّف النشاط التجاري (businessId) مطلوب.');
    } else {
      sanitized.businessId = bizId;
    }
  }

  if (!isPartial || raw.name !== undefined) {
    const name = sanitizeCatalogText(raw.name, 160);
    if (name.length < 2) {
      errors.push('اسم المنتج أو الخدمة مطلوب ويجب أن لا يقل عن حرفين.');
    } else {
      sanitized.name = name;
    }
  }

  if (!isPartial || raw.category !== undefined) {
    const category = sanitizeCatalogText(raw.category, 80);
    if (!category) {
      errors.push('تصنيف المنتج أو الخدمة مطلوب.');
    } else {
      sanitized.category = category;
    }
  }

  if (!isPartial || raw.type !== undefined || raw.itemType !== undefined) {
    const rawType = String(raw.type ?? raw.itemType ?? 'product').trim().toLowerCase();
    if (rawType === 'product' || rawType === 'service') {
      sanitized.type = rawType;
    } else if (rawType === 'منتج') {
      sanitized.type = 'product';
    } else if (rawType === 'خدمة' || rawType === 'خدمه') {
      sanitized.type = 'service';
    } else {
      errors.push('نوع الصنف يجب أن يكون product (منتج) أو service (خدمة).');
    }
  }

  if (!isPartial || raw.price !== undefined) {
    const price = Number(raw.price);
    if (!Number.isFinite(price) || price < 0 || price > CATALOG_MAX_PRICE) {
      errors.push('السعر يجب أن يكون رقماً صحيحاً أكبر من أو يساوي صفر.');
    } else {
      sanitized.price = Math.round(price * 100) / 100;
    }
  }

  if (raw.comparePrice !== undefined && raw.comparePrice !== null && raw.comparePrice !== '') {
    const comparePrice = Number(raw.comparePrice);
    if (!Number.isFinite(comparePrice) || comparePrice < 0 || comparePrice > CATALOG_MAX_PRICE) {
      errors.push('السعر قبل الخصم يجب أن يكون رقماً صالحاً.');
    } else {
      sanitized.comparePrice = Math.round(comparePrice * 100) / 100;
    }
  } else if (raw.comparePrice === null || raw.comparePrice === '') {
    sanitized.comparePrice = undefined;
  }

  if (!isPartial || raw.description !== undefined) {
    sanitized.description = sanitizeCatalogText(raw.description ?? '', 2000);
  }

  if (raw.unit !== undefined) {
    const unit = sanitizeCatalogText(raw.unit ?? '', 50);
    sanitized.unit = unit || undefined;
  }

  if (raw.sku !== undefined) {
    const sku = sanitizeCatalogText(raw.sku ?? '', 60);
    sanitized.sku = sku || undefined;
  }

  if (raw.stockQuantity !== undefined) {
    if (raw.stockQuantity === null || raw.stockQuantity === '') {
      sanitized.stockQuantity = null;
    } else {
      const stock = Number(raw.stockQuantity);
      if (!Number.isFinite(stock) || stock < 0 || stock > CATALOG_MAX_STOCK) {
        errors.push('كمية المخزون يجب أن تكون رقماً صحيحاً غير سالب.');
      } else {
        sanitized.stockQuantity = Math.floor(stock);
      }
    }
  }

  if (raw.isFeatured !== undefined) {
    if (typeof raw.isFeatured === 'boolean') {
      sanitized.isFeatured = raw.isFeatured;
    } else {
      const strVal = String(raw.isFeatured).trim().toLowerCase();
      sanitized.isFeatured = ['true', '1', 'yes', 'نعم', 'مميز'].includes(strVal);
    }
  }

  if (raw.preparationTime !== undefined) {
    const prep = sanitizeCatalogText(raw.preparationTime ?? '', 60);
    sanitized.preparationTime = prep || undefined;
  }

  if (raw.tags !== undefined) {
    if (Array.isArray(raw.tags)) {
      sanitized.tags = raw.tags
        .map((t) => sanitizeCatalogText(String(t), 40))
        .filter(Boolean)
        .slice(0, 12);
    } else if (typeof raw.tags === 'string') {
      sanitized.tags = raw.tags
        .split(/[,،]/)
        .map((t) => sanitizeCatalogText(t, 40))
        .filter(Boolean)
        .slice(0, 12);
    }
  }

  if (raw.galleryImages !== undefined) {
    if (!Array.isArray(raw.galleryImages)) {
      errors.push('معرض الصور (galleryImages) يجب أن يكون مصفوفة روابط.');
    } else {
      const safeGallery: string[] = [];
      for (const gUrl of raw.galleryImages.slice(0, 5)) {
        const gCheck = validateCatalogImageUrl(gUrl);
        if (!gCheck.valid) {
          errors.push(gCheck.error || 'أحد روابط معرض الصور غير صالح.');
        } else if (gCheck.normalizedUrl) {
          safeGallery.push(gCheck.normalizedUrl);
        }
      }
      sanitized.galleryImages = safeGallery;
    }
  }

  if (raw.variants !== undefined) {
    const varCheck = sanitizeProductVariants(raw.variants);
    if (!varCheck.valid) {
      errors.push(varCheck.error || 'خيارات الصنف غير صالحة.');
    } else {
      sanitized.variants = varCheck.variants;
    }
  }

  if (!isPartial || raw.isAvailable !== undefined) {
    if (typeof raw.isAvailable === 'boolean') {
      sanitized.isAvailable = raw.isAvailable;
    } else if (raw.isAvailable === undefined) {
      sanitized.isAvailable = true;
    } else {
      const strVal = String(raw.isAvailable).trim().toLowerCase();
      sanitized.isAvailable = !['false', '0', 'no', 'لا', 'غير متاح'].includes(strVal);
    }
  }

  if (raw.imageUrl !== undefined) {
    const imgCheck = validateCatalogImageUrl(raw.imageUrl);
    if (!imgCheck.valid) {
      errors.push(imgCheck.error || 'رابط الصورة غير صالح.');
    } else {
      sanitized.imageUrl = imgCheck.normalizedUrl;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors: [], sanitized };
}

/**
 * Enforces business catalog quota (default 150 products per business).
 */
export function validateCatalogQuota(
  currentCount: number,
  incomingCount: number,
  maxProductsLimit = DEFAULT_MAX_PRODUCTS_LIMIT
): { allowed: boolean; remaining: number; error?: string } {
  const safeMax = Math.max(1, Number(maxProductsLimit) || DEFAULT_MAX_PRODUCTS_LIMIT);
  const safeCurrent = Math.max(0, Number(currentCount) || 0);
  const safeIncoming = Math.max(0, Number(incomingCount) || 0);
  const remaining = Math.max(0, safeMax - safeCurrent);

  if (safeIncoming > remaining) {
    return {
      allowed: false,
      remaining,
      error: `عذراً، الحد الأقصى للكتالوج هو ${safeMax} صنفاً. المتبقي حالياً: ${remaining} صنف فقط.`,
    };
  }
  return { allowed: true, remaining: remaining - safeIncoming };
}

/**
 * Computes discount percentage (0 if no valid discount).
 */
export function computeDiscountPercent(product: Pick<Product, 'price' | 'comparePrice'>): number {
  if (!product.comparePrice || product.comparePrice <= product.price || product.comparePrice <= 0) {
    return 0;
  }
  return Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100);
}

/**
 * Pure bulk price adjustment engine (supports percentage or fixed delta, optional seasonal discount comparePrice).
 */
export function computeBulkPriceAdjustment(
  allProducts: Product[],
  businessId: string,
  input: BulkPriceAdjustmentInput
): BulkPriceAdjustmentResult {
  const mode = input.mode === 'fixed' ? 'fixed' : 'percentage';
  const val = Number(input.value);
  if (!Number.isFinite(val)) {
    return {
      valid: false,
      error: 'قيمة تعديل السعر يجب أن تكون رقماً صالحاً.',
      updatedProducts: [],
      allProducts,
    };
  }
  if (mode === 'percentage' && (val < -90 || val > 500)) {
    return {
      valid: false,
      error: 'نسبة تعديل السعر يجب أن تكون بين -90% و +500%.',
      updatedProducts: [],
      allProducts,
    };
  }
  if (mode === 'fixed' && Math.abs(val) > CATALOG_MAX_PRICE) {
    return {
      valid: false,
      error: 'قيمة التعديل الثابتة خارج النطاق المسموح.',
      updatedProducts: [],
      allProducts,
    };
  }

  const idSet =
    Array.isArray(input.productIds) && input.productIds.length > 0
      ? new Set(input.productIds.map(String))
      : null;
  const targetCat = input.category ? normalizeArabicCatalogText(input.category) : null;

  if (!idSet && !targetCat) {
    return {
      valid: false,
      error: 'يرجى تحديد أصناف محددة أو قسم لتطبيق تعديل الأسعار.',
      updatedProducts: [],
      allProducts,
    };
  }

  const nowIso = new Date().toISOString();
  const updatedProducts: Product[] = [];

  const nextAll = allProducts.map((p) => {
    if (p.businessId !== businessId) return p;
    const matchId = idSet ? idSet.has(p.id) : false;
    const matchCat = targetCat ? normalizeArabicCatalogText(p.category) === targetCat : false;
    if (!matchId && !matchCat) return p;

    const currentPrice = Number(p.price) || 0;
    const computedPrice =
      mode === 'percentage'
        ? currentPrice * (1 + val / 100)
        : currentPrice + val;
    const nextPrice = Math.min(
      CATALOG_MAX_PRICE,
      Math.max(0, Math.round(computedPrice * 100) / 100)
    );

    let nextComparePrice = p.comparePrice;
    if (input.applyAsDiscount && nextPrice < currentPrice) {
      nextComparePrice = Math.max(currentPrice, Number(p.comparePrice) || 0);
    } else if (nextComparePrice !== undefined && nextComparePrice <= nextPrice) {
      nextComparePrice = undefined;
    }

    const updated: Product = {
      ...p,
      price: nextPrice,
      comparePrice: nextComparePrice,
      updatedAt: nowIso,
    };
    updatedProducts.push(updated);
    return updated;
  });

  return {
    valid: true,
    updatedProducts,
    allProducts: nextAll,
  };
}

/**
 * Server-side catalog filtering, Arabic-normalized search, sorting, and pagination.
 */
export function queryBusinessCatalog(
  allProducts: Product[],
  businessId?: string,
  params: CatalogQueryParams = {}
): CatalogQueryResult {
  const baseList = businessId
    ? allProducts.filter((p) => p.businessId === businessId)
    : [...allProducts];

  let filtered = [...baseList];

  if (params.category && params.category !== 'all') {
    const targetCat = normalizeArabicCatalogText(params.category);
    filtered = filtered.filter((p) => normalizeArabicCatalogText(p.category) === targetCat);
  }

  if (params.type && params.type !== 'all') {
    filtered = filtered.filter((p) => (p.type || 'product') === params.type);
  }

  if (params.availableOnly) {
    filtered = filtered.filter((p) => p.isAvailable !== false);
  }

  if (params.inStockOnly) {
    filtered = filtered.filter((p) => isProductOrderable(p, 1));
  }

  if (params.featuredOnly) {
    filtered = filtered.filter((p) => Boolean(p.isFeatured));
  }

  if (params.discountedOnly) {
    filtered = filtered.filter((p) => computeDiscountPercent(p) > 0);
  }

  if (typeof params.minPrice === 'number' && Number.isFinite(params.minPrice)) {
    filtered = filtered.filter((p) => Number(p.price) >= params.minPrice!);
  }

  if (typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice)) {
    filtered = filtered.filter((p) => Number(p.price) <= params.maxPrice!);
  }

  if (params.searchQuery && params.searchQuery.trim()) {
    const q = normalizeArabicCatalogText(params.searchQuery);
    filtered = filtered.filter((p) => {
      const hay = normalizeArabicCatalogText(
        `${p.name} ${p.description || ''} ${p.category || ''} ${p.unit || ''} ${p.sku || ''} ${(p.tags || []).join(' ')}`
      );
      return hay.includes(q);
    });
  }

  // Sorting
  const sortBy = params.sortBy || 'newest';
  if (sortBy === 'featured') {
    filtered.sort((a, b) => {
      const fa = a.isFeatured ? 1 : 0;
      const fb = b.isFeatured ? 1 : 0;
      if (fb !== fa) return fb - fa;
      return computeDiscountPercent(b) - computeDiscountPercent(a);
    });
  } else if (sortBy === 'price_asc' || (sortBy === 'price' && params.sortOrder === 'asc')) {
    filtered.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sortBy === 'price_desc' || (sortBy === 'price' && params.sortOrder !== 'asc')) {
    filtered.sort((a, b) => Number(b.price) - Number(a.price));
  } else if (sortBy === 'name_asc' || sortBy === 'name') {
    filtered.sort((a, b) =>
      params.sortOrder === 'desc'
        ? b.name.localeCompare(a.name, 'ar')
        : a.name.localeCompare(b.name, 'ar')
    );
  } else if (sortBy === 'discount_desc') {
    filtered.sort((a, b) => computeDiscountPercent(b) - computeDiscountPercent(a));
  }

  const totalFiltered = filtered.length;
  const rawLimit =
    typeof params.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0
      ? Math.min(Math.floor(params.limit), 200)
      : totalFiltered || 50;
  const rawOffset =
    typeof params.offset === 'number' && Number.isFinite(params.offset) && params.offset >= 0
      ? Math.floor(params.offset)
      : 0;

  const paged = filtered.slice(rawOffset, rawOffset + rawLimit);
  const hasMore = rawOffset + paged.length < totalFiltered;

  return {
    items: paged,
    totalFiltered,
    totalBusinessItems: baseList.length,
    pagination: {
      total: totalFiltered,
      limit: rawLimit,
      offset: rawOffset,
      hasMore,
      nextOffset: hasMore ? rawOffset + paged.length : null,
    },
  };
}

/**
 * Computes distinct categories with counts and price summaries for a business catalog.
 */
export function computeCatalogCategories(
  allProducts: Product[],
  businessId: string
): CatalogCategorySummary[] {
  const bizProducts = allProducts.filter((p) => p.businessId === businessId);
  const map = new Map<string, Product[]>();

  for (const p of bizProducts) {
    const cat = (p.category || 'عام').trim();
    const arr = map.get(cat) || [];
    arr.push(p);
    map.set(cat, arr);
  }

  const summaries: CatalogCategorySummary[] = [];
  for (const [name, list] of map.entries()) {
    const prices = list.map((i) => Number(i.price) || 0);
    const sum = prices.reduce((acc, v) => acc + v, 0);
    summaries.push({
      name,
      totalCount: list.length,
      availableCount: list.filter((i) => i.isAvailable !== false).length,
      productsCount: list.filter((i) => (i.type || 'product') === 'product').length,
      servicesCount: list.filter((i) => i.type === 'service').length,
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
      avgPrice: prices.length ? Math.round((sum / prices.length) * 100) / 100 : 0,
    });
  }

  return summaries.sort((a, b) => b.totalCount - a.totalCount);
}

/**
 * Computes comprehensive catalog analytics and real completeness metrics for a business.
 */
export function computeCatalogStats(
  allProducts: Product[],
  businessId: string,
  maxProductsLimit = DEFAULT_MAX_PRODUCTS_LIMIT
): CatalogStatsSummary {
  const bizProducts = allProducts.filter((p) => p.businessId === businessId);
  const safeMax = Math.max(1, Number(maxProductsLimit) || DEFAULT_MAX_PRODUCTS_LIMIT);
  const totalItems = bizProducts.length;
  const availableItems = bizProducts.filter((p) => p.isAvailable !== false).length;
  const unavailableItems = totalItems - availableItems;
  const productsCount = bizProducts.filter((p) => (p.type || 'product') === 'product').length;
  const servicesCount = bizProducts.filter((p) => p.type === 'service').length;
  const discountedItemsCount = bizProducts.filter((p) => computeDiscountPercent(p) > 0).length;
  const featuredItemsCount = bizProducts.filter((p) => Boolean(p.isFeatured)).length;
  const outOfStockCount = bizProducts.filter((p) => getProductStockStatus(p) === 'out_of_stock').length;
  const lowStockCount = bizProducts.filter((p) => getProductStockStatus(p) === 'low_stock').length;
  const categories = new Set(bizProducts.map((p) => (p.category || 'عام').trim()));
  const prices = bizProducts.map((p) => Number(p.price) || 0);
  const sum = prices.reduce((acc, v) => acc + v, 0);

  // Measurable completeness score: image + description + valid category + price > 0
  let completenessSum = 0;
  for (const p of bizProducts) {
    let score = 0;
    if (p.imageUrl && p.imageUrl.trim().length > 0) score += 25;
    if (p.description && p.description.trim().length >= 10) score += 25;
    if (p.category && p.category.trim().length > 0) score += 25;
    if (Number(p.price) > 0) score += 25;
    completenessSum += score;
  }
  const completenessPercent = totalItems > 0 ? Math.round(completenessSum / totalItems) : 0;

  return {
    businessId,
    totalItems,
    availableItems,
    unavailableItems,
    productsCount,
    servicesCount,
    discountedItemsCount,
    featuredItemsCount,
    outOfStockCount,
    lowStockCount,
    completenessPercent,
    categoriesCount: categories.size,
    maxProductsLimit: safeMax,
    remainingQuota: Math.max(0, safeMax - totalItems),
    quotaUsagePercent: Math.min(100, Math.round((totalItems / safeMax) * 100)),
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    avgPrice: prices.length ? Math.round((sum / prices.length) * 100) / 100 : 0,
  };
}

/**
 * Generates a formatted Arabic share message & direct URL for an individual catalog item.
 */
export function buildProductSharePayload(params: {
  product: Pick<Product, 'id' | 'name' | 'price' | 'comparePrice' | 'unit' | 'category'>;
  businessName: string;
  businessSlug?: string;
  currency?: string;
  originUrl?: string;
  selectedVariantLabel?: string;
  effectivePrice?: number;
}): { shareUrl: string; shareText: string } {
  const currency = params.currency || 'ج.م';
  const baseOrigin = (params.originUrl || '').replace(/\/+$/, '');
  const query = new URLSearchParams();
  if (params.businessSlug) query.set('store', params.businessSlug);
  query.set('product', params.product.id);
  const shareUrl = baseOrigin ? `${baseOrigin}/?${query.toString()}` : `?${query.toString()}`;
  const priceVal = params.effectivePrice ?? params.product.price;
  const variantSuffix = params.selectedVariantLabel ? ` (${params.selectedVariantLabel})` : '';
  const unitSuffix = params.product.unit ? ` / ${params.product.unit}` : '';
  const shareText = `${params.product.name}${variantSuffix} — ${priceVal} ${currency}${unitSuffix} لدى ${params.businessName}\n${shareUrl}`;
  return { shareUrl, shareText };
}

/**
 * Parses a single RFC-4180 CSV line supporting quoted fields and escaped quotes.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses and validates a CSV string (supporting Arabic or English headers) into catalog product payloads.
 */
export function parseCatalogCsvImport(
  csvText: string,
  businessId: string
): {
  validItems: Omit<Product, 'id'>[];
  rowErrors: { row: number; error: string }[];
} {
  const cleaned = String(csvText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { validItems: [], rowErrors: [{ row: 0, error: 'ملف CSV فارغ.' }] };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      validItems: [],
      rowErrors: [{ row: 1, error: 'يجب أن يحتوي الملف على سطر عناوين وصف منتج واحد على الأقل.' }],
    };
  }

  const rawHeaders = parseCsvLine(lines[0]).map((h) => normalizeArabicCatalogText(h));
  const headerMap: Record<string, number> = {};

  rawHeaders.forEach((h, idx) => {
    if (['name', 'الاسم', 'اسم المنتج', 'اسم الصنف', 'اسم المنتج او الخدمه'].includes(h)) {
      headerMap.name = idx;
    } else if (['category', 'القسم', 'التصنيف'].includes(h)) {
      headerMap.category = idx;
    } else if (['type', 'item_type', 'النوع'].includes(h)) {
      headerMap.type = idx;
    } else if (['price', 'السعر'].includes(h)) {
      headerMap.price = idx;
    } else if (['compareprice', 'compare_price', 'السعر قبل الخصم', 'سعر المقارنه'].includes(h)) {
      headerMap.comparePrice = idx;
    } else if (['unit', 'الوحده'].includes(h)) {
      headerMap.unit = idx;
    } else if (['sku', 'الكود', 'رمز الصنف', 'كود المنتج'].includes(h)) {
      headerMap.sku = idx;
    } else if (['stock', 'stockquantity', 'stock_quantity', 'المخزون', 'الكميه'].includes(h)) {
      headerMap.stockQuantity = idx;
    } else if (['featured', 'isfeatured', 'is_featured', 'مميز'].includes(h)) {
      headerMap.isFeatured = idx;
    } else if (['preparationtime', 'preparation_time', 'مده التجهيز', 'وقت التجهيز'].includes(h)) {
      headerMap.preparationTime = idx;
    } else if (['description', 'الوصف'].includes(h)) {
      headerMap.description = idx;
    } else if (['isavailable', 'is_available', 'متاح', 'التوفر'].includes(h)) {
      headerMap.isAvailable = idx;
    } else if (['imageurl', 'image_url', 'الصوره', 'رابط الصوره'].includes(h)) {
      headerMap.imageUrl = idx;
    }
  });

  if (headerMap.name === undefined || headerMap.price === undefined) {
    return {
      validItems: [],
      rowErrors: [
        {
          row: 1,
          error: 'عناوين الأعمدة المطلوبة غير مكتملة. يجب وجود عمودي الاسم (name) والسعر (price) على الأقل.',
        },
      ],
    };
  }

  const validItems: Omit<Product, 'id'>[] = [];
  const rowErrors: { row: number; error: string }[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawItem: Record<string, any> = {
      businessId,
      name: cols[headerMap.name] ?? '',
      category: headerMap.category !== undefined ? cols[headerMap.category] || 'عام' : 'عام',
      type: headerMap.type !== undefined ? cols[headerMap.type] || 'product' : 'product',
      price: cols[headerMap.price],
      comparePrice: headerMap.comparePrice !== undefined ? cols[headerMap.comparePrice] : undefined,
      unit: headerMap.unit !== undefined ? cols[headerMap.unit] : undefined,
      sku: headerMap.sku !== undefined ? cols[headerMap.sku] : undefined,
      stockQuantity: headerMap.stockQuantity !== undefined ? cols[headerMap.stockQuantity] : undefined,
      isFeatured: headerMap.isFeatured !== undefined ? cols[headerMap.isFeatured] : undefined,
      preparationTime:
        headerMap.preparationTime !== undefined ? cols[headerMap.preparationTime] : undefined,
      description: headerMap.description !== undefined ? cols[headerMap.description] : '',
      isAvailable: headerMap.isAvailable !== undefined ? cols[headerMap.isAvailable] : true,
      imageUrl: headerMap.imageUrl !== undefined ? cols[headerMap.imageUrl] : '',
    };

    const validated = validateProductInput(rawItem);
    if (!validated.valid || !validated.sanitized) {
      rowErrors.push({ row: i + 1, error: validated.errors.join(' | ') });
    } else {
      validItems.push({
        businessId,
        name: validated.sanitized.name!,
        category: validated.sanitized.category || 'عام',
        type: validated.sanitized.type || 'product',
        price: validated.sanitized.price!,
        comparePrice: validated.sanitized.comparePrice,
        description: validated.sanitized.description || '',
        imageUrl: validated.sanitized.imageUrl || '',
        isAvailable: validated.sanitized.isAvailable !== false,
        unit: validated.sanitized.unit,
        sku: validated.sanitized.sku,
        stockQuantity: validated.sanitized.stockQuantity,
        isFeatured: validated.sanitized.isFeatured,
        preparationTime: validated.sanitized.preparationTime,
      });
    }
  }

  return { validItems, rowErrors };
}

/**
 * Escapes a CSV cell and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
function escapeSafeCsvCell(value: unknown): string {
  let str = value === undefined || value === null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes catalog products to UTF-8 BOM CSV safe for Excel and spreadsheet apps.
 */
export function serializeCatalogToCsv(products: Product[]): string {
  const headers = [
    'id',
    'sku',
    'name',
    'category',
    'type',
    'price',
    'comparePrice',
    'unit',
    'stockQuantity',
    'isFeatured',
    'preparationTime',
    'isAvailable',
    'description',
    'imageUrl',
  ];

  const rows = products.map((p) =>
    [
      p.id,
      p.sku ?? '',
      p.name,
      p.category,
      p.type || 'product',
      p.price,
      p.comparePrice ?? '',
      p.unit ?? '',
      p.stockQuantity ?? '',
      p.isFeatured ? 'true' : 'false',
      p.preparationTime ?? '',
      p.isAvailable !== false ? 'true' : 'false',
      p.description || '',
      p.imageUrl || '',
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );

  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
}

/**
 * Maps an application Product object to a Supabase PostgreSQL `products` row.
 */
export function mapProductToSupabaseRow(p: Product): Record<string, any> {
  return {
    id: String(p.id),
    business_id: String(p.businessId),
    name: p.name || '',
    category: p.category || 'عام',
    price: Number(p.price) || 0,
    compare_price: p.comparePrice !== undefined && p.comparePrice !== null ? Number(p.comparePrice) : null,
    description: p.description || '',
    image_url: p.imageUrl || '',
    is_available: p.isAvailable !== false,
    item_type: p.type || (p as any).itemType || 'product',
  };
}

/**
 * Maps a Supabase PostgreSQL `products` row back to an application Product object.
 */
export function mapSupabaseRowToProduct(row: Record<string, any>): Product {
  const itemType = String(row.item_type || row.type || 'product').toLowerCase() === 'service' ? 'service' : 'product';
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    name: String(row.name || ''),
    category: String(row.category || 'عام'),
    type: itemType,
    price: Number(row.price) || 0,
    comparePrice: row.compare_price !== null && row.compare_price !== undefined ? Number(row.compare_price) : undefined,
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    isAvailable: row.is_available !== false,
    unit: row.unit ? String(row.unit) : undefined,
    sku: row.sku ? String(row.sku) : undefined,
    stockQuantity:
      row.stock_quantity !== null && row.stock_quantity !== undefined
        ? Number(row.stock_quantity)
        : undefined,
    isFeatured: Boolean(row.is_featured),
    preparationTime: row.preparation_time ? String(row.preparation_time) : undefined,
  };
}
