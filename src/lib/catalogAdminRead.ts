import type { Product, ProductVariant } from '../types';
import type {
  CatalogCategorySummary,
  CatalogQueryParams,
  CatalogStatsSummary,
} from '../utils/catalogEngine';
import { supabase, isDemoSupabaseRuntime, isSupabaseConfigured } from './supabaseClient';

export interface AuthenticatedCatalogScope {
  tenantId: string;
  businessId: string;
  branchId?: string | null;
}

export interface CatalogAdminBranch {
  id: string;
  name: string;
  code?: string;
  phone?: string;
  address?: string;
}

export interface CatalogAdminBusinessProjection {
  id: string;
  tenantId: string;
  organizationId?: string;
  name: string;
  code?: string;
  status: string;
  profile: {
    bio: string;
    governorate: string;
    markaz: string;
    village: string;
    workingHours: string;
    logoUrl: string;
    coverUrl: string;
    promotionalImages: string[];
    googleMapsUrl: string;
    facebookUrl: string;
    instagramUrl: string;
    tiktokUrl: string;
    publicEnabled: boolean;
    publicContactEnabled: boolean;
    publicContactConsentAuditVerified: boolean;
  };
  bizcatalog: Record<string, unknown>;
}

export interface CatalogAdminProviderProjection {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  kind?: string;
  description?: string;
  slug?: string;
  status?: string;
  verified: boolean;
  featured: boolean;
}

export interface CatalogAdminReadResult {
  success: boolean;
  products: Product[];
  categories: CatalogCategorySummary[];
  stats: CatalogStatsSummary | null;
  total: number;
  totalFiltered: number;
  business: CatalogAdminBusinessProjection | null;
  provider: CatalogAdminProviderProjection | null;
  selectedBranchId: string;
  branches: CatalogAdminBranch[];
  catalogReadiness?: string;
  message?: string;
  error?: string;
}

type UnknownRow = Record<string, unknown>;

const emptyResult = (error?: string): CatalogAdminReadResult => ({
  success: false,
  products: [],
  categories: [],
  stats: null,
  total: 0,
  totalFiltered: 0,
  business: null,
  provider: null,
  selectedBranchId: '',
  branches: [],
  error,
});

const asRecord = (value: unknown): UnknownRow =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRow
    : {};

const asArray = (value: unknown): UnknownRow[] =>
  Array.isArray(value)
    ? value.filter((row): row is UnknownRow => Boolean(row) && typeof row === 'object' && !Array.isArray(row))
    : [];

const asText = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
const asNumber = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

function mapCatalogRows(payload: unknown, scope: AuthenticatedCatalogScope): {
  valid: boolean;
  products: Product[];
  branches: CatalogAdminBranch[];
  selectedBranchId: string;
  business: CatalogAdminBusinessProjection | null;
  provider: CatalogAdminProviderProjection | null;
  catalogReadiness?: string;
  message?: string;
} {
  const root = asRecord(payload);
  const business = asRecord(root.business);
  const businessProfile = asRecord(business.profile);
  if (
    asText(business.id) !== scope.businessId ||
    asText(business.tenantId) !== scope.tenantId ||
    !asText(business.name) ||
    !asText(business.status) ||
    !root.business ||
    typeof root.business !== 'object' ||
    Array.isArray(root.business) ||
    !business.profile ||
    typeof business.profile !== 'object' ||
    Array.isArray(business.profile) ||
    !Array.isArray(root.items) ||
    !Array.isArray(root.prices) ||
    !Array.isArray(root.options) ||
    !Array.isArray(root.branches)
  ) {
    return { valid: false, products: [], branches: [], selectedBranchId: '', business: null, provider: null };
  }

  const businessProjection: CatalogAdminBusinessProjection = {
    id: scope.businessId,
    tenantId: scope.tenantId,
    ...(asText(business.organizationId) ? { organizationId: asText(business.organizationId) } : {}),
    name: asText(business.name),
    ...(asText(business.code) ? { code: asText(business.code) } : {}),
    status: asText(business.status),
    profile: {
      bio: asText(businessProfile.bio),
      governorate: asText(businessProfile.governorate),
      markaz: asText(businessProfile.markaz),
      village: asText(businessProfile.village),
      workingHours: asText(businessProfile.workingHours),
      logoUrl: asText(businessProfile.logoUrl),
      coverUrl: asText(businessProfile.coverUrl),
      promotionalImages: Array.isArray(businessProfile.promotionalImages)
        ? businessProfile.promotionalImages.filter((value): value is string => typeof value === 'string').map((value) => value.trim()).filter(Boolean).slice(0, 10)
        : [],
      googleMapsUrl: asText(businessProfile.google_maps_url),
      facebookUrl: asText(businessProfile.facebookUrl),
      instagramUrl: asText(businessProfile.instagramUrl),
      tiktokUrl: asText(businessProfile.tiktokUrl),
      publicEnabled: businessProfile.publicEnabled === true,
      publicContactEnabled: businessProfile.public_contact_enabled === true,
      publicContactConsentAuditVerified: businessProfile.public_contact_consent_audit_verified === true,
    },
    bizcatalog: asRecord(business.bizcatalog),
  };

  let provider: CatalogAdminProviderProjection | null = null;
  if (root.provider != null) {
    const providerRow = asRecord(root.provider);
    const providerId = asText(providerRow.id);
    const providerName = asText(providerRow.name);
    if (!providerId || !providerName) {
      return { valid: false, products: [], branches: [], selectedBranchId: '', business: null, provider: null };
    }
    provider = {
      id: providerId,
      name: providerName,
      ...(asText(providerRow.nameAr) ? { nameAr: asText(providerRow.nameAr) } : {}),
      ...(asText(providerRow.nameEn) ? { nameEn: asText(providerRow.nameEn) } : {}),
      ...(asText(providerRow.kind) ? { kind: asText(providerRow.kind) } : {}),
      ...(asText(providerRow.description) ? { description: asText(providerRow.description) } : {}),
      ...(asText(providerRow.slug) ? { slug: asText(providerRow.slug) } : {}),
      ...(asText(providerRow.status) ? { status: asText(providerRow.status) } : {}),
      verified: providerRow.verified === true,
      featured: providerRow.featured === true,
    };
  }

  const selectedBranchId = asText(root.selectedBranchId);
  if (scope.branchId && selectedBranchId !== scope.branchId) {
    return { valid: false, products: [], branches: [], selectedBranchId: '', business: null, provider: null };
  }

  const rawBranches = root.branches as unknown[];
  const branches = asArray(root.branches).flatMap((row) => {
    const id = asText(row.id);
    const name = asText(row.name);
    return id && name ? [{
      id,
      name,
      code: asText(row.code) || undefined,
      phone: asText(row.phone) || undefined,
      address: asText(row.address) || undefined,
    }] : [];
  });
  if (
    branches.length !== rawBranches.length ||
    new Set(branches.map((branch) => branch.id)).size !== branches.length ||
    (branches.length > 0 && !branches.some((branch) => branch.id === selectedBranchId)) ||
    (branches.length === 0 && Boolean(selectedBranchId))
  ) {
    return { valid: false, products: [], branches: [], selectedBranchId: '', business: null, provider: null };
  }

  const items = asArray(root.items);
  const prices = asArray(root.prices);
  const options = asArray(root.options);
  const warehouses = asArray(root.warehouses);
  const stockBalances = asArray(root.stockBalances);

  // The server already scopes these rows. Re-check the returned tenant,
  // business and branch dimensions before converting them into UI objects.
  const invalidItemScope = items.some((item) =>
    asText(item.tenant_id) !== scope.tenantId ||
    asText(item.business_id) !== scope.businessId ||
    (item.branch_id != null && asText(item.branch_id) !== selectedBranchId)
  );
  if (invalidItemScope) {
    return { valid: false, products: [], branches: [], selectedBranchId, business: null, provider: null };
  }

  const warehouseBranchById = new Map<string, string>();
  for (const warehouse of warehouses) {
    const id = asText(warehouse.id);
    if (id) warehouseBranchById.set(id, asText(warehouse.branchId) || selectedBranchId);
  }

  const stockByProduct = new Map<string, number>();
  const trackedProducts = new Set<string>();
  for (const balance of stockBalances) {
    const productId = asText(balance.product_id);
    const warehouseId = asText(balance.warehouse_id);
    const branchForWarehouse = warehouseBranchById.get(warehouseId);
    if (!productId || !warehouseId || !branchForWarehouse) continue;
    if (branchForWarehouse !== selectedBranchId) continue;
    trackedProducts.add(productId);
    const onHand = asNumber(balance.quantity_on_hand) ?? 0;
    const reserved = asNumber(balance.quantity_reserved) ?? 0;
    stockByProduct.set(productId, (stockByProduct.get(productId) || 0) + onHand - reserved);
  }

  const products = items.flatMap((item): Product[] => {
    const id = asText(item.id);
    if (!id) return [];
    const metadata = asRecord(item.metadata);
    const publicMetadata = asRecord(metadata.catalog_public);
    const category = asText(publicMetadata.category || publicMetadata.category_name) || 'عام';
    const itemType = asText(item.item_type).toUpperCase();
    const name = asText(item.name_ar) || asText(item.name_en);
    if (!name) return [];

    const itemPrices = prices.filter((price) =>
      asText(price.catalog_item_id) === id &&
      asText(price.status).toUpperCase() === 'ACTIVE' &&
      (price.branch_id == null || asText(price.branch_id) === selectedBranchId)
    );
    const branchPrice = itemPrices.find((price) => asText(price.branch_id) === selectedBranchId);
    const globalPrice = itemPrices.find((price) => price.branch_id == null);
    const selectedPrice = branchPrice || globalPrice;
    const price = asNumber(selectedPrice?.unit_price) ?? 0;
    const comparePrice = asNumber(publicMetadata.compare_price);
    const itemOptions = options.filter((option) =>
      asText(option.catalog_item_id) === id &&
      asText(option.status).toUpperCase() === 'ACTIVE'
    );
    const variants: ProductVariant[] = itemOptions.flatMap((option) => {
      const optionId = asText(option.id);
      const label = asText(option.name_ar) || asText(option.name_en);
      const priceDelta = asNumber(option.price_delta);
      if (!optionId || !label || priceDelta === undefined) return [];
      return [{ id: optionId, label, priceDelta, isAvailable: true }];
    });

    const itemStatus = asText(item.status).toUpperCase();
    const isAvailable = itemStatus === 'ACTIVE' && publicMetadata.is_available !== false;
    const stockQuantity = trackedProducts.has(id) ? (stockByProduct.get(id) || 0) : null;

    return [{
      id,
      businessId: scope.businessId,
      name,
      category,
      type: itemType === 'SERVICE' ? 'service' : 'product',
      price,
      ...(comparePrice !== undefined && comparePrice > price ? { comparePrice } : {}),
      description: asText(item.description),
      imageUrl: asText(publicMetadata.image_url),
      isAvailable,
      ...(asText(publicMetadata.unit) ? { unit: asText(publicMetadata.unit) } : {}),
      ...(asText(item.sku) ? { sku: asText(item.sku) } : {}),
      stockQuantity,
      isFeatured: publicMetadata.is_featured === true,
      ...(variants.length ? { variants } : {}),
      ...(Array.isArray(publicMetadata.tags)
        ? { tags: publicMetadata.tags.filter((tag): tag is string => typeof tag === 'string').slice(0, 30) }
        : {}),
      ...(asText(item.updated_at) ? { updatedAt: asText(item.updated_at) } : {}),
    }];
  });

  return {
    valid: true,
    products,
    branches,
    selectedBranchId,
    business: businessProjection,
    provider,
    catalogReadiness: asText(root.catalogReadiness) || undefined,
    message: asText(root.message) || undefined,
  };
}

export function filterAuthenticatedCatalogProducts(
  products: Product[],
  params: CatalogQueryParams = {},
): Product[] {
  let result = [...products];
  const search = asText(params.searchQuery).toLocaleLowerCase();
  if (search) {
    result = result.filter((product) =>
      [product.name, product.description, product.category, product.sku || '']
        .some((value) => value.toLocaleLowerCase().includes(search))
    );
  }
  if (params.category && params.category !== 'all') {
    result = result.filter((product) => product.category === params.category);
  }
  if (params.type && params.type !== 'all') result = result.filter((product) => product.type === params.type);
  if (params.availableOnly) result = result.filter((product) => product.isAvailable);
  if (params.discountedOnly) result = result.filter((product) => Boolean(product.comparePrice && product.comparePrice > product.price));
  if (params.featuredOnly) result = result.filter((product) => product.isFeatured);
  if (params.inStockOnly) result = result.filter((product) => {
    const quantity = product.stockQuantity;
    return quantity == null || quantity > 0;
  });
  if (params.minPrice !== undefined) result = result.filter((product) => product.price >= params.minPrice!);
  if (params.maxPrice !== undefined) result = result.filter((product) => product.price <= params.maxPrice!);

  switch (params.sortBy) {
    case 'price_asc': result.sort((a, b) => a.price - b.price); break;
    case 'price_desc': result.sort((a, b) => b.price - a.price); break;
    case 'name_asc': result.sort((a, b) => a.name.localeCompare(b.name, 'ar')); break;
    case 'discount_desc':
      result.sort((a, b) =>
        ((b.comparePrice || 0) - b.price) - ((a.comparePrice || 0) - a.price)
      );
      break;
    case 'newest': result.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')); break;
    default: result.sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured))); break;
  }
  const offset = Math.max(0, Math.floor(params.offset || 0));
  const limit = Math.min(150, Math.max(1, Math.floor(params.limit || 150)));
  return result.slice(offset, offset + limit);
}

function buildCategories(products: Product[]): CatalogCategorySummary[] {
  const grouped = new Map<string, Product[]>();
  for (const product of products) {
    grouped.set(product.category, [...(grouped.get(product.category) || []), product]);
  }
  return Array.from(grouped.entries()).map(([name, rows]) => {
    const prices = rows.map((row) => row.price);
    const productRows = rows.filter((row) => row.type === 'product');
    const availableRows = rows.filter((row) => row.isAvailable);
    return {
      name,
      totalCount: rows.length,
      availableCount: availableRows.length,
      productsCount: productRows.length,
      servicesCount: rows.length - productRows.length,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      avgPrice: prices.reduce((sum, value) => sum + value, 0) / prices.length,
    };
  });
}

function buildStats(businessId: string, products: Product[]): CatalogStatsSummary {
  const prices = products.map((row) => row.price);
  const discountedItemsCount = products.filter((row) => Boolean(row.comparePrice && row.comparePrice > row.price)).length;
  const featuredItemsCount = products.filter((row) => row.isFeatured).length;
  const outOfStockCount = products.filter((row) => row.stockQuantity !== null && row.stockQuantity !== undefined && row.stockQuantity <= 0).length;
  const productCount = products.length;
  const maxProductsLimit = 150;
  return {
    businessId,
    totalItems: productCount,
    availableItems: products.filter((row) => row.isAvailable).length,
    unavailableItems: products.filter((row) => !row.isAvailable).length,
    productsCount: products.filter((row) => row.type === 'product').length,
    servicesCount: products.filter((row) => row.type === 'service').length,
    discountedItemsCount,
    featuredItemsCount,
    outOfStockCount,
    lowStockCount: products.filter((row) => {
      const quantity = row.stockQuantity;
      return quantity !== null && quantity !== undefined && quantity > 0 && quantity <= 5;
    }).length,
    completenessPercent: productCount
      ? Math.round(products.filter((row) => row.name && row.description && row.imageUrl).length / productCount * 100)
      : 0,
    categoriesCount: new Set(products.map((row) => row.category)).size,
    maxProductsLimit,
    remainingQuota: Math.max(0, maxProductsLimit - productCount),
    quotaUsagePercent: Math.min(100, productCount / maxProductsLimit * 100),
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    avgPrice: prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : 0,
  };
}

export function mapCatalogAdminReadResponse(
  payload: unknown,
  scope: AuthenticatedCatalogScope,
  params: CatalogQueryParams = {},
): CatalogAdminReadResult {
  if (!scope.tenantId || !scope.businessId) return emptyResult('CATALOG_SCOPE_REQUIRED');
  const mapped = mapCatalogRows(payload, scope);
  if (!mapped.valid) return emptyResult('CATALOG_SCOPE_MISMATCH');
  const allProducts = mapped.products;
  const filtered = filterAuthenticatedCatalogProducts(allProducts, params);
  const totalFiltered = (() => {
    const noPaging = filterAuthenticatedCatalogProducts(allProducts, { ...params, offset: 0, limit: 150 });
    return noPaging.length;
  })();
  return {
    success: true,
    products: filtered,
    categories: buildCategories(allProducts),
    stats: buildStats(scope.businessId, allProducts),
    total: allProducts.length,
    totalFiltered,
    business: mapped.business,
    provider: mapped.provider,
    selectedBranchId: mapped.selectedBranchId,
    branches: mapped.branches,
    catalogReadiness: mapped.catalogReadiness,
    message: mapped.message,
  };
}

export async function fetchAuthenticatedBusinessCatalog(
  scope: AuthenticatedCatalogScope,
  params: CatalogQueryParams = {},
): Promise<CatalogAdminReadResult> {
  if (!isDemoSupabaseRuntime || !isSupabaseConfigured || !supabase) {
    return emptyResult('CATALOG_DEMO_RUNTIME_REQUIRED');
  }
  if (!scope.tenantId || !scope.businessId) return emptyResult('CATALOG_SCOPE_REQUIRED');

  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.user || !sessionData.session.access_token) {
      return emptyResult('AUTH_REQUIRED');
    }

    const { data, error } = await supabase.functions.invoke('catalog-admin', {
      body: {
        action: 'CATALOG_READ',
        tenantId: scope.tenantId,
        businessId: scope.businessId,
        ...(scope.branchId ? { branchId: scope.branchId } : {}),
      },
    });
    if (error) return emptyResult('CATALOG_READ_FAILED');
    return mapCatalogAdminReadResponse(data, scope, params);
  } catch {
    return emptyResult('CATALOG_READ_UNAVAILABLE');
  }
}
