import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicDirectoryPageUrl, mapPublicCatalogDirectoryPayload } from './publicCatalogClient';

const basePayload: any = {
  accessMode: 'PUBLIC_DIRECTORY_READ_ONLY',
  businesses: [{
    id: 'biz-1',
    status: 'ACTIVE',
    publicEnabled: true,
    catalogPublished: true,
    code: 'MNTY-1',
    name: 'نشاط تجريبي',
    category: 'مطاعم وكافيهات',
    activityGroupCode: 'food_grocery',
    selectedBranchId: 'branch-1',
    branches: [{ id: 'branch-1', name: 'الفرع الرئيسي' }],
    operationalStatus: 'ACTIVE',
    provider: { name: 'نشاط تجريبي', verified: true },
    profile: {
      category: 'مطاعم وكافيهات',
      governorate: 'الغربية',
      markaz: 'طنطا',
      village: '',
      logoUrl: 'https://cdn.example.test/logo.png',
      coverUrl: 'https://cdn.example.test/cover.png',
      public_contact_enabled: false,
      public_contact_consent_audit_verified: false,
      phoneDisplay: '01000000000',
      whatsappNumber: '201000000000',
      address: 'عنوان خاص',
      google_maps_url: 'https://maps.google.com/?q=1,2',
    },
    items: [{
      id: 'item-public',
      status: 'ACTIVE',
      item_type: 'PRODUCT',
      name_ar: 'منتج معلن',
      description: '',
      metadata: { catalog_public: { is_available: true, show_price: true, category: 'قهوة' } },
    }],
    prices: [{
      catalog_item_id: 'item-public',
      branch_id: 'branch-1',
      unit_price: 120,
      currency: 'EGP',
      status: 'ACTIVE',
      effective_from: '2026-01-01T00:00:00.000Z',
      effective_to: null,
      version: 1,
    }],
  }],
};

test('maps only an explicit public, active directory response', () => {
  const result = mapPublicCatalogDirectoryPayload(basePayload);
  assert.equal(result.businesses.length, 1);
  assert.equal(result.businesses[0].functionalGroupId, 'dining');
  assert.equal(result.businesses[0].isPublicReadOnly, true);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].price, 120);
});


test('preserves a valid nextCursor for the next directory page', () => {
  const payload = structuredClone(basePayload);
  payload.pagination = { pageSize: 20, hasMore: true, nextCursor: 'signed-cursor-2' };
  const result = mapPublicCatalogDirectoryPayload(payload);
  assert.deepEqual(result.pagination, {
    pageSize: 20,
    hasMore: true,
    nextCursor: 'signed-cursor-2',
  });
});

test('fails closed on an incomplete pagination cursor', () => {
  const payload = structuredClone(basePayload);
  payload.pagination = { pageSize: 20, hasMore: true, nextCursor: null };
  const result = mapPublicCatalogDirectoryPayload(payload);
  assert.equal(result.pagination.hasMore, false);
  assert.equal(result.pagination.nextCursor, null);
});

test('builds a GET URL with a cursor query parameter without changing the endpoint path', () => {
  const url = new URL(buildPublicDirectoryPageUrl('https://demo.supabase.co/', 'cursor/with+symbols'));
  assert.equal(url.origin, 'https://demo.supabase.co');
  assert.equal(url.pathname, '/functions/v1/public-catalog-directory');
  assert.equal(url.searchParams.get('cursor'), 'cursor/with+symbols');
});

test('does not expose phone, WhatsApp, address or map without audited consent', () => {
  const result = mapPublicCatalogDirectoryPayload(basePayload);
  const business = result.businesses[0];
  assert.equal(business.phone, '');
  assert.equal(business.ownerWhatsApp, '');
  assert.equal(business.address, '');
  assert.equal(business.googleMapsUrl, '');
  assert.equal(business.messagingPrivacy?.enabled, false);
});

test('allows public contact only when both owner consent and audit verification are true', () => {
  const payload = structuredClone(basePayload);
  payload.businesses[0].profile.public_contact_enabled = true;
  payload.businesses[0].profile.public_contact_consent_audit_verified = true;
  const business = mapPublicCatalogDirectoryPayload(payload).businesses[0];
  assert.equal(business.phone, '01000000000');
  assert.equal(business.ownerWhatsApp, '201000000000');
  assert.equal(business.address, 'عنوان خاص');
  assert.match(business.googleMapsUrl || '', /^https:\/\/maps\.google\.com\//);
});

test('fails closed when the response is not marked read-only', () => {
  assert.throws(() => mapPublicCatalogDirectoryPayload({ businesses: basePayload.businesses }), /عقد القراءة الآمنة/);
});

test('omits products without explicit availability, public-price permission and a matching active price', () => {
  const payload = structuredClone(basePayload);
  payload.businesses[0].items.push(
    { id: 'hidden-price', status: 'ACTIVE', item_type: 'PRODUCT', name_ar: 'سعر مخفي', description: '', metadata: { catalog_public: { is_available: true, show_price: false, category: 'عام' } } },
    { id: 'not-available', status: 'ACTIVE', item_type: 'PRODUCT', name_ar: 'غير متاح', description: '', metadata: { catalog_public: { is_available: false, show_price: true, category: 'عام' } } },
    { id: 'no-price', status: 'ACTIVE', item_type: 'PRODUCT', name_ar: 'بلا سعر', description: '', metadata: { catalog_public: { is_available: true, show_price: true, category: 'عام' } } },
  );
  const products = mapPublicCatalogDirectoryPayload(payload).products;
  assert.deepEqual(products.map((product) => product.id), ['item-public']);
});
