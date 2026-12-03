import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAuthenticatedCatalogProducts,
  mapCatalogAdminReadResponse,
} from './catalogAdminRead';

const scope = {
  tenantId: 'MNTY-PLATFORM',
  businessId: '11111111-1111-4111-8111-111111111111',
  branchId: 'branch-a',
};

const response = {
  business: {
    id: scope.businessId,
    tenantId: scope.tenantId,
    organizationId: 'org-demo',
    name: 'نشاط تجريبي',
    code: 'DEMO-001',
    status: 'ACTIVE',
    profile: {
      bio: 'وصف النشاط',
      governorate: 'الغربية',
      markaz: 'طنطا',
      village: '',
      workingHours: '9-5',
      logoUrl: 'https://example.com/logo.png',
      coverUrl: 'https://example.com/cover.png',
      promotionalImages: ['https://example.com/promo-1.png'],
      google_maps_url: 'https://maps.google.com/?q=demo',
      facebookUrl: 'https://facebook.com/demo',
      instagramUrl: '',
      tiktokUrl: '',
      publicEnabled: false,
      public_contact_enabled: false,
      public_contact_consent_audit_verified: false,
    },
    bizcatalog: { currency: 'EGP', deliveryFee: 10 },
  },
  provider: {
    id: 'provider-demo',
    name: 'نشاط تجريبي',
    nameAr: 'نشاط تجريبي',
    kind: 'business',
    status: 'ACTIVE',
    verified: false,
    featured: false,
  },
  branches: [{ id: 'branch-a', name: 'الفرع الرئيسي', phone: '01000000000', address: 'طنطا' }],
  selectedBranchId: 'branch-a',
  items: [
    {
      id: 'item-a',
      tenant_id: scope.tenantId,
      business_id: scope.businessId,
      branch_id: 'branch-a',
      item_type: 'PRODUCT',
      name_ar: 'قهوة عربية',
      description: 'بن محمص',
      sku: 'COF-1',
      status: 'ACTIVE',
      metadata: { catalog_public: { category: 'قهوة', image_url: '/coffee.png', is_featured: true } },
      updated_at: '2026-12-01T12:00:00.000Z',
    },
    {
      id: 'item-b',
      tenant_id: scope.tenantId,
      business_id: scope.businessId,
      branch_id: null,
      item_type: 'SERVICE',
      name_ar: 'خدمة توصيل',
      description: 'توصيل محلي',
      status: 'INACTIVE',
      metadata: { catalog_public: { category: 'خدمات' } },
    },
  ],
  prices: [
    { catalog_item_id: 'item-a', branch_id: null, currency: 'EGP', unit_price: '80', status: 'ACTIVE' },
    { catalog_item_id: 'item-a', branch_id: 'branch-a', currency: 'EGP', unit_price: '95', status: 'ACTIVE' },
  ],
  options: [
    { id: 'option-a', catalog_item_id: 'item-a', name_ar: 'وسط', price_delta: '10', status: 'ACTIVE' },
  ],
  warehouses: [{ id: 'warehouse-a', branchId: 'branch-a', name: 'مخزن الفرع' }],
  stockBalances: [
    { product_id: 'item-a', warehouse_id: 'warehouse-a', quantity_on_hand: '7', quantity_reserved: '2' },
  ],
};

test('maps authenticated CATALOG_READ payload using the branch-specific current price', () => {
  const result = mapCatalogAdminReadResponse(response, scope);
  assert.equal(result.success, true);
  assert.equal(result.products.length, 2);
  assert.equal(result.products[0].price, 95);
  assert.equal(result.products[0].stockQuantity, 5);
  assert.equal(result.products[0].variants?.[0].label, 'وسط');
  assert.equal(result.products[0].businessId, scope.businessId);
  assert.equal(result.products[1].isAvailable, false);
  assert.equal(result.business?.id, scope.businessId);
  assert.equal(result.business?.tenantId, scope.tenantId);
  assert.equal(result.business?.profile.governorate, 'الغربية');
  assert.equal(result.business?.profile.publicContactEnabled, false);
  assert.equal(result.business?.bizcatalog.currency, 'EGP');
  assert.equal(result.provider?.id, 'provider-demo');
  assert.equal(result.branches[0].phone, '01000000000');
  assert.equal(result.selectedBranchId, 'branch-a');
});

test('rejects a response from a different tenant or business', () => {
  assert.equal(
    mapCatalogAdminReadResponse({ ...response, business: { ...response.business, id: '22222222-2222-4222-8222-222222222222' } }, scope).success,
    false,
  );
  assert.equal(
    mapCatalogAdminReadResponse({ ...response, business: { ...response.business, tenantId: 'OTHER-TENANT' } }, scope).success,
    false,
  );
});

test('rejects returned item rows that cross tenant, business, or selected branch scope', () => {
  const foreignBusiness = {
    ...response,
    items: [{ ...response.items[0], business_id: '22222222-2222-4222-8222-222222222222' }],
  };
  assert.equal(mapCatalogAdminReadResponse(foreignBusiness, scope).success, false);

  const foreignTenant = {
    ...response,
    items: [{ ...response.items[0], tenant_id: 'OTHER-TENANT' }],
  };
  assert.equal(mapCatalogAdminReadResponse(foreignTenant, scope).success, false);

  const otherBranch = {
    ...response,
    items: [{ ...response.items[0], branch_id: 'branch-b' }],
  };
  assert.equal(mapCatalogAdminReadResponse(otherBranch, scope).success, false);
});

test('rejects a selected branch different from the caller branch scope', () => {
  assert.equal(
    mapCatalogAdminReadResponse({ ...response, selectedBranchId: 'branch-b' }, scope).success,
    false,
  );
});

test('rejects malformed catalog payloads without reading partially trusted rows', () => {
  assert.equal(mapCatalogAdminReadResponse({ ...response, items: null }, scope).success, false);
  assert.equal(mapCatalogAdminReadResponse({ ...response, prices: null }, scope).success, false);
  assert.equal(mapCatalogAdminReadResponse(null, scope).success, false);
});

test('catalog query filters operate only on the mapped business collection', () => {
  const mapped = mapCatalogAdminReadResponse(response, scope);
  assert.deepEqual(
    filterAuthenticatedCatalogProducts(mapped.products, { searchQuery: 'قهوة' }).map((p) => p.id),
    ['item-a'],
  );
  assert.deepEqual(
    filterAuthenticatedCatalogProducts(mapped.products, { type: 'service' }).map((p) => p.id),
    ['item-b'],
  );
  assert.deepEqual(
    filterAuthenticatedCatalogProducts(mapped.products, { availableOnly: true }).map((p) => p.id),
    ['item-a'],
  );
  assert.deepEqual(
    filterAuthenticatedCatalogProducts(mapped.products, { minPrice: 90, limit: 1 }).map((p) => p.id),
    ['item-a'],
  );
});


test('rejects a selected branch not present in the authorized branch list', () => {
  const invalid = { ...response, selectedBranchId: 'branch-b' };
  assert.equal(mapCatalogAdminReadResponse(invalid, scope).success, false);
});

test('accepts metadata-only business state when no active branch exists', () => {
  const noBranch = {
    ...response,
    branches: [],
    selectedBranchId: '',
    items: [],
    prices: [],
    options: [],
    warehouses: [],
    stockBalances: [],
    catalogReadiness: 'BRANCH_REQUIRED',
    message: 'يلزم إعداد فرع قبل إدارة المنتجات والأسعار.',
  };
  const result = mapCatalogAdminReadResponse(noBranch, { tenantId: scope.tenantId, businessId: scope.businessId });
  assert.equal(result.success, true);
  assert.equal(result.business?.id, scope.businessId);
  assert.equal(result.catalogReadiness, 'BRANCH_REQUIRED');
  assert.equal(result.products.length, 0);
  assert.equal(result.selectedBranchId, '');
});

test('rejects a malformed authenticated business projection', () => {
  const invalid = { ...response, business: { ...response.business, profile: null } };
  assert.equal(mapCatalogAdminReadResponse(invalid, scope).success, false);
});

test('rejects malformed or duplicate branch entries', () => {
  const malformed = { ...response, branches: [{ id: 'branch-a', name: '' }] };
  const duplicate = { ...response, branches: [response.branches[0], response.branches[0]] };
  assert.equal(mapCatalogAdminReadResponse(malformed, scope).success, false);
  assert.equal(mapCatalogAdminReadResponse(duplicate, scope).success, false);
});
