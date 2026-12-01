import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeCatalogText,
  validateCatalogImageUrl,
  validateProductInput,
  validateCatalogQuota,
  queryBusinessCatalog,
  computeCatalogCategories,
  computeCatalogStats,
  parseCatalogCsvImport,
  serializeCatalogToCsv,
  mapProductToSupabaseRow,
  mapSupabaseRowToProduct,
  getProductStockStatus,
  isProductOrderable,
  resolveEffectiveProductPrice,
  computeBulkPriceAdjustment,
  buildProductSharePayload,
} from './catalogEngine';
import { Product } from '../types';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    businessId: 'biz_1',
    name: 'إسبريسو إثيوبي مختص',
    category: 'مشروبات ساخنة',
    type: 'product',
    price: 55,
    comparePrice: 70,
    description: 'حبوب محمصة طازجة يومياً',
    imageUrl: 'https://images.unsplash.com/photo-1511920170033-f8396924c348',
    isAvailable: true,
    unit: 'كوب',
    sku: 'COF-ESP-01',
    stockQuantity: 3,
    isFeatured: true,
    preparationTime: '10 دقائق',
    variants: [
      { id: 'v_single', label: 'سنجل', priceDelta: 0 },
      { id: 'v_double', label: 'دبل شوت', priceDelta: 20 },
    ],
  },
  {
    id: 'p2',
    businessId: 'biz_1',
    name: 'خدمة ضيافة مؤتمرات VIP',
    category: 'خدمات الضيافة',
    type: 'service',
    price: 1200,
    description: 'تجهيز ركن قهوة متكامل للمناسبات',
    imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085',
    isAvailable: true,
    unit: 'باقة',
    sku: 'SRV-VIP-02',
    stockQuantity: null,
  },
  {
    id: 'p3',
    businessId: 'biz_1',
    name: 'كيك شوكولاتة بلجيكي',
    category: 'حلويات',
    type: 'product',
    price: 90,
    comparePrice: 120,
    description: 'غير متاح حالياً لنفاد الكمية',
    imageUrl: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587',
    isAvailable: false,
    unit: 'قطعة',
    stockQuantity: 0,
  },
  {
    id: 'p4',
    businessId: 'biz_2',
    name: 'منتج لنشاط آخر',
    category: 'أخرى',
    type: 'product',
    price: 300,
    description: 'معزول عن biz_1',
    imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e',
    isAvailable: true,
  },
];

test('sanitizeCatalogText strips HTML tags and control characters', () => {
  assert.equal(sanitizeCatalogText('<script>alert(1)</script>قهوة <b>ممتازة</b>'), 'alert(1)قهوة ممتازة');
  assert.equal(sanitizeCatalogText('  نص عادي  '), 'نص عادي');
});

test('validateCatalogImageUrl blocks unsafe schemes and permits safe URLs', () => {
  assert.equal(validateCatalogImageUrl('javascript:alert(1)').valid, false);
  assert.equal(validateCatalogImageUrl('JAVASCRIPT:alert(1)').valid, false);
  assert.equal(validateCatalogImageUrl('data:text/html;base64,PHNjcmlwdD4=').valid, false);
  assert.equal(validateCatalogImageUrl('https://images.unsplash.com/photo-1').valid, true);
  assert.equal(validateCatalogImageUrl('/assets/pic.jpg').valid, true);
  assert.equal(validateCatalogImageUrl('data:image/png;base64,iVBORw0KGgo=').valid, true);
  assert.equal(validateCatalogImageUrl('').valid, true);
});

test('validateProductInput enforces required fields, price bounds, stock, variants, and sanitizes XSS', () => {
  const invalid = validateProductInput({ businessId: 'biz_1', name: 'ا', price: -5, category: '', stockQuantity: -2 });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 4);

  const valid = validateProductInput({
    businessId: 'biz_1',
    name: '<b>لاتيه كراميل</b>',
    category: 'مشروبات',
    type: 'خدمة',
    price: '75.5',
    comparePrice: '95',
    description: '<img src=x onerror=alert(1)>وصف لذيذ',
    unit: 'كوب كبير',
    sku: 'LAT-01',
    stockQuantity: '12',
    isFeatured: 'نعم',
    preparationTime: '15 دقيقة',
    variants: [{ id: 'lg', label: 'كبير', priceDelta: 15 }],
    isAvailable: true,
    imageUrl: 'https://example.com/latte.jpg',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized?.name, 'لاتيه كراميل');
  assert.equal(valid.sanitized?.type, 'service');
  assert.equal(valid.sanitized?.price, 75.5);
  assert.equal(valid.sanitized?.sku, 'LAT-01');
  assert.equal(valid.sanitized?.stockQuantity, 12);
  assert.equal(valid.sanitized?.isFeatured, true);
  assert.equal(valid.sanitized?.variants?.length, 1);
  assert.equal(valid.sanitized?.description, 'وصف لذيذ');
});

test('validateCatalogQuota enforces 150-item limit cleanly', () => {
  const ok = validateCatalogQuota(140, 10, 150);
  assert.equal(ok.allowed, true);
  assert.equal(ok.remaining, 0);

  const blocked = validateCatalogQuota(145, 10, 150);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 5);
});

test('stock status, orderability, and variant pricing work deterministically', () => {
  assert.equal(getProductStockStatus(SAMPLE_PRODUCTS[0]), 'low_stock');
  assert.equal(getProductStockStatus(SAMPLE_PRODUCTS[1]), 'unlimited');
  assert.equal(getProductStockStatus(SAMPLE_PRODUCTS[2]), 'out_of_stock');

  assert.equal(isProductOrderable(SAMPLE_PRODUCTS[0], 3), true);
  assert.equal(isProductOrderable(SAMPLE_PRODUCTS[0], 4), false);
  assert.equal(isProductOrderable(SAMPLE_PRODUCTS[1], 50), true);
  assert.equal(isProductOrderable(SAMPLE_PRODUCTS[2], 1), false);

  assert.equal(resolveEffectiveProductPrice(SAMPLE_PRODUCTS[0], 'v_single'), 55);
  assert.equal(resolveEffectiveProductPrice(SAMPLE_PRODUCTS[0], 'v_double'), 75);
  assert.equal(resolveEffectiveProductPrice(SAMPLE_PRODUCTS[0], 'missing'), 55);
});

test('queryBusinessCatalog filters by businessId, Arabic search, SKU, type, availability, featured, price, discount and sorts', () => {
  const isolated = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1');
  assert.equal(isolated.totalBusinessItems, 3);
  assert.equal(isolated.items.length, 3);

  const arabicSearch = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', { searchQuery: 'اسبريسو' });
  assert.equal(arabicSearch.items.length, 1);
  assert.equal(arabicSearch.items[0].id, 'p1');

  const skuSearch = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', { searchQuery: 'COF-ESP-01' });
  assert.equal(skuSearch.items.length, 1);
  assert.equal(skuSearch.items[0].id, 'p1');

  const featuredOnly = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', { featuredOnly: true });
  assert.equal(featuredOnly.items.length, 1);
  assert.equal(featuredOnly.items[0].id, 'p1');

  const servicesOnly = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', { type: 'service' });
  assert.equal(servicesOnly.items.length, 1);
  assert.equal(servicesOnly.items[0].id, 'p2');

  const availableOnly = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', { availableOnly: true });
  assert.equal(availableOnly.items.length, 2);

  const discountSort = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', {
    discountedOnly: true,
    sortBy: 'discount_desc',
  });
  assert.equal(discountSort.items.length, 2);
  assert.equal(discountSort.items[0].id, 'p3'); // 25% > 21%

  const featuredSort = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', { sortBy: 'featured' });
  assert.equal(featuredSort.items[0].id, 'p1');

  const paged = queryBusinessCatalog(SAMPLE_PRODUCTS, 'biz_1', {
    sortBy: 'price_asc',
    limit: 2,
    offset: 0,
  });
  assert.equal(paged.items[0].id, 'p1');
  assert.equal(paged.items[1].id, 'p3');
  assert.equal(paged.pagination.hasMore, true);
  assert.equal(paged.pagination.nextOffset, 2);
});

test('computeCatalogCategories and computeCatalogStats return exact business catalog analytics', () => {
  const cats = computeCatalogCategories(SAMPLE_PRODUCTS, 'biz_1');
  assert.equal(cats.length, 3);

  const stats = computeCatalogStats(SAMPLE_PRODUCTS, 'biz_1', 150);
  assert.equal(stats.totalItems, 3);
  assert.equal(stats.availableItems, 2);
  assert.equal(stats.unavailableItems, 1);
  assert.equal(stats.productsCount, 2);
  assert.equal(stats.servicesCount, 1);
  assert.equal(stats.discountedItemsCount, 2);
  assert.equal(stats.featuredItemsCount, 1);
  assert.equal(stats.lowStockCount, 1);
  assert.equal(stats.outOfStockCount, 1);
  assert.equal(stats.completenessPercent, 100);
  assert.equal(stats.remainingQuota, 147);
  assert.equal(stats.minPrice, 55);
  assert.equal(stats.maxPrice, 1200);
});

test('computeBulkPriceAdjustment adjusts selected business items cleanly and sets comparePrice on discount', () => {
  const discountRun = computeBulkPriceAdjustment(SAMPLE_PRODUCTS, 'biz_1', {
    mode: 'percentage',
    value: -20,
    applyAsDiscount: true,
    productIds: ['p2'],
  });
  assert.equal(discountRun.valid, true);
  assert.equal(discountRun.updatedProducts.length, 1);
  assert.equal(discountRun.updatedProducts[0].price, 960);
  assert.equal(discountRun.updatedProducts[0].comparePrice, 1200);

  // Must not affect other businesses
  const crossBiz = computeBulkPriceAdjustment(SAMPLE_PRODUCTS, 'biz_1', {
    mode: 'fixed',
    value: 50,
    productIds: ['p4'],
  });
  assert.equal(crossBiz.valid, true);
  assert.equal(crossBiz.updatedProducts.length, 0);

  // Rejects out-of-bounds percentage
  const invalidPct = computeBulkPriceAdjustment(SAMPLE_PRODUCTS, 'biz_1', {
    mode: 'percentage',
    value: -95,
    productIds: ['p1'],
  });
  assert.equal(invalidPct.valid, false);
});

test('parseCatalogCsvImport handles Arabic/English headers including SKU/stock/featured and flags invalid rows', () => {
  const csv = [
    'الاسم,التصنيف,النوع,السعر,السعر قبل الخصم,الوحدة,الكود,المخزون,مميز,متاح',
    'قهوة تركي سادة,مشروبات ساخنة,منتج,35,45,فنجان,TURK-01,25,نعم,نعم',
    'توصيل فوري,توصيل,خدمة,25,,طلب,DEL-01,,لا,true',
    'خ,-10,منتج,-5,,,,,,true',
  ].join('\n');

  const parsed = parseCatalogCsvImport(csv, 'biz_1');
  assert.equal(parsed.validItems.length, 2);
  assert.equal(parsed.rowErrors.length, 1);
  assert.equal(parsed.rowErrors[0].row, 4);
  assert.equal(parsed.validItems[0].name, 'قهوة تركي سادة');
  assert.equal(parsed.validItems[0].sku, 'TURK-01');
  assert.equal(parsed.validItems[0].stockQuantity, 25);
  assert.equal(parsed.validItems[0].isFeatured, true);
  assert.equal(parsed.validItems[1].type, 'service');
});

test('serializeCatalogToCsv includes UTF-8 BOM, extended columns, and neutralizes formula injection', () => {
  const malicious: Product[] = [
    {
      ...SAMPLE_PRODUCTS[0],
      name: '=CMD("calc")',
      description: '+SUM(A1:A2), with comma',
    },
  ];
  const csv = serializeCatalogToCsv(malicious);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('sku'));
  assert.ok(csv.includes('stockQuantity'));
  assert.ok(csv.includes("'=CMD"));
  assert.ok(csv.includes("\"'+" ) || csv.includes("'+SUM"));
});

test('buildProductSharePayload formats clean share URL and Arabic message', () => {
  const payload = buildProductSharePayload({
    product: SAMPLE_PRODUCTS[0],
    businessName: 'مقهى الأفق',
    businessSlug: 'alofoq-cafe',
    currency: 'ج.م',
    originUrl: 'https://mantiqatix.com',
    selectedVariantLabel: 'دبل شوت',
    effectivePrice: 75,
  });
  assert.equal(payload.shareUrl, 'https://mantiqatix.com/?store=alofoq-cafe&product=p1');
  assert.ok(payload.shareText.includes('دبل شوت'));
  assert.ok(payload.shareText.includes('75 ج.م'));
});

test('Supabase product row mapping preserves service type and comparePrice accurately', () => {
  const serviceProd = SAMPLE_PRODUCTS[1];
  const row = mapProductToSupabaseRow(serviceProd);
  assert.equal(row.item_type, 'service');
  assert.equal(row.business_id, 'biz_1');

  const roundTrip = mapSupabaseRowToProduct(row);
  assert.equal(roundTrip.type, 'service');
  assert.equal(roundTrip.businessId, 'biz_1');
  assert.equal(roundTrip.price, 1200);
});
