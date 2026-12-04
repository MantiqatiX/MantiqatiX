import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicActivityShareUrl, buildPublicBranchShareUrl, buildPublicDirectoryRequestHeaders, buildPublicDirectorySearchText, getPublicActivityDistanceKm, isPublicDirectoryLaunchEnabledForConfig, mapPublicDirectoryPayload, matchesNormalizedPublicDirectorySearchText, matchesPublicDirectorySearch, normalizePublicDirectorySearchText, sortPublicDirectoryByDistance } from './publicPagesDirectory';
import { selectPublicBranch } from '../../supabase/functions/public-catalog-directory/_shared/public-branch-selection.mjs';
import { sanitizePublicText } from '../../supabase/functions/public-catalog-directory/_shared/public-text-visibility.mjs';

const baseBusiness = {
  id: 'business-1',
  status: 'ACTIVE',
  name: 'نشاط تجريبي موافق على النشر',
  activityClassificationType: 'activity',
  activitySpecialty: 'تجارة البن والمشروبات',
  publicEnabled: true,
  catalogPublished: true,
  selectedBranchId: 'branch-1',
  profile: {
    category: 'تجارة',
    public_contact_enabled: true,
    public_contact_consent_audit_verified: true,
    phoneDisplay: '01000000000',
    whatsappUrl: 'https://wa.me/201000000000',
    address: 'شارع عام',
    google_maps_url: 'https://maps.google.com/?q=1',
    additionalContactPhones: ['01012345678', '+201098765432'],
  },
  provider: { verified: true },
  branches: [{ id: 'branch-1', name: 'الفرع الرئيسي', code: 'MAIN', status: 'ACTIVE', address: 'شارع التحرير', phoneDisplay: '01012345678', whatsappUrl: 'https://wa.me/201012345678', googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=30.0444%2C31.2357', latitude: 30.0444, longitude: 31.2357 }],
  items: [{
    id: 'item-1',
    status: 'ACTIVE',
    name_ar: 'منتج معلن',
    item_type: 'PRODUCT',
    metadata: { catalog_public: { is_available: true, show_price: true, unit: 'قطعة' } },
  }],
  prices: [{
    catalog_item_id: 'item-1',
    branch_id: 'branch-1',
    currency: 'EGP',
    unit_price: 25,
    // The deployed Edge Function returns a sanitized price projection:
    // catalog_item_id, branch_id, currency and unit_price only.
  }],
};

const payload = (businesses: unknown[]) => ({
  accessMode: 'PUBLIC_DIRECTORY_READ_ONLY',
  businesses,
});

test('accepts explicitly published active businesses and current public prices', () => {
  const result = mapPublicDirectoryPayload(payload([baseBusiness]), new Date('2026-12-02T00:00:00.000Z'));
  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'نشاط تجريبي موافق على النشر');
  assert.equal(result[0].activityClassificationType, 'activity');
  assert.equal(result[0].activitySpecialty, 'تجارة البن والمشروبات');
  assert.equal(result[0].items[0].price, 25);
  assert.equal(result[0].publicPhone, '01000000000');
  assert.equal(result[0].whatsappUrl, 'https://wa.me/201000000000');
  assert.deepEqual(result[0].additionalContactPhones, ['01012345678', '+201098765432']);
});

test('rejects inactive and unpublished customer businesses but allows platform-owned showcase cards', () => {
  const unpublished = { ...baseBusiness, publicEnabled: false, catalogPublished: false };
  const inactive = { ...baseBusiness, id: 'business-2', status: 'SUSPENDED' };
  const showcase = {
    ...baseBusiness,
    id: 'showcase-1',
    publicEnabled: false,
    catalogPublished: false,
    isOfficialShowcase: true,
  };
  const result = mapPublicDirectoryPayload(payload([unpublished, inactive, showcase]));
  assert.deepEqual(result.map((business) => business.id), ['showcase-1']);
  assert.deepEqual(result[0].items, [], 'showcase cards without owner catalog publication must not expose items');
});

test('hides all contact fields unless consent and its audit evidence are both true', () => {
  const withoutConsent = {
    ...baseBusiness,
    profile: { ...baseBusiness.profile, public_contact_consent_audit_verified: false },
  };
  const [business] = mapPublicDirectoryPayload(payload([withoutConsent]));
  assert.equal(business.publicPhone, '');
  assert.equal(business.whatsappUrl, '');
  assert.equal(business.address, '');
  assert.equal(business.mapsUrl, '');
  assert.deepEqual(business.additionalContactPhones, []);
});

test('selects only a branch belonging to the requested activity', () => {
  const branches = [
    { id: 'branch-1', status: 'ACTIVE' },
    { id: 'branch-2', status: 'ACTIVE' },
    { id: 'branch-inactive', status: 'INACTIVE' },
  ];
  assert.equal(selectPublicBranch(branches, '').id, 'branch-1');
  assert.equal(selectPublicBranch(branches, 'branch-2').id, 'branch-2');
  assert.equal(selectPublicBranch(branches, 'branch-inactive'), null);
  assert.equal(selectPublicBranch(branches, 'branch-from-another-business'), null);
});

test('builds a branch-specific share URL without losing existing query parameters', () => {
  const url = new URL(buildPublicBranchShareUrl('https://example.com/?source=share', { id: 'business-1', slug: 'coffee-house' }, { id: 'branch-2' }));
  assert.equal(url.searchParams.get('source'), 'share');
  assert.equal(url.searchParams.get('activity'), 'coffee-house');
  assert.equal(url.searchParams.get('branch_id'), 'branch-2');
});

test('returns branch coordinates only when public contact consent and audit are both verified', () => {
  const [withConsent] = mapPublicDirectoryPayload(payload([baseBusiness]));
  assert.equal(withConsent.branches[0].latitude, 30.0444);
  assert.equal(withConsent.branches[0].longitude, 31.2357);
  assert.equal(withConsent.branches[0].address, 'شارع التحرير');
  assert.equal(withConsent.branches[0].phoneDisplay, '01012345678');
  assert.equal(withConsent.selectedBranchId, 'branch-1');

  const withoutConsent = {
    ...baseBusiness,
    profile: { ...baseBusiness.profile, public_contact_consent_audit_verified: false },
  };
  const [privateLocation] = mapPublicDirectoryPayload(payload([withoutConsent]));
  assert.equal(privateLocation.branches[0].latitude, null);
  assert.equal(privateLocation.branches[0].longitude, null);
  assert.equal(privateLocation.branches[0].address, '');
  assert.equal(privateLocation.branches[0].phoneDisplay, '');
});

test('calculates nearest published branch distance and sorts only geocoded activities', () => {
  const [cairo] = mapPublicDirectoryPayload(payload([baseBusiness]));
  const [alexandria] = mapPublicDirectoryPayload(payload([{
    ...baseBusiness,
    id: 'business-alex',
    branches: [{ id: 'branch-alex', name: 'فرع الإسكندرية', latitude: 31.2001, longitude: 29.9187 }],
  }]));
  const [noLocation] = mapPublicDirectoryPayload(payload([{
    ...baseBusiness,
    id: 'business-no-location',
    branches: [{ id: 'branch-no-location', name: 'فرع بلا إحداثيات', latitude: null, longitude: null }],
  }]));
  const origin = { latitude: 30.0444, longitude: 31.2357 };

  assert.equal(getPublicActivityDistanceKm(cairo, origin), 0);
  assert.ok((getPublicActivityDistanceKm(alexandria, origin) ?? 0) > 170 && (getPublicActivityDistanceKm(alexandria, origin) ?? 0) < 190);
  assert.equal(getPublicActivityDistanceKm(noLocation, origin), null);
  assert.deepEqual(sortPublicDirectoryByDistance([alexandria, noLocation, cairo], origin).map((item) => item.id), [
    'business-1',
    'business-alex',
  ]);
});

test('does not expose unapproved, inactive or stale item prices', () => {
  const withPrivateItems = {
    ...baseBusiness,
    items: [
      ...baseBusiness.items,
      { id: 'private', status: 'ACTIVE', name_ar: 'غير معلن', metadata: { catalog_public: { is_available: false, show_price: true } } },
      { id: 'no-price', status: 'ACTIVE', name_ar: 'بدون سعر معلن', metadata: { catalog_public: { is_available: true, show_price: false } } },
    ],
    prices: [
      ...baseBusiness.prices,
      { catalog_item_id: 'item-1', branch_id: 'branch-1', currency: 'EGP', unit_price: 999, version: 2, status: 'ACTIVE', effective_from: '2027-01-01T00:00:00.000Z', effective_to: null },
    ],
  };
  const [business] = mapPublicDirectoryPayload(payload([withPrivateItems]), new Date('2026-12-02T00:00:00.000Z'));
  assert.deepEqual(business.items.map((item) => item.id), ['item-1', 'no-price']);
  assert.equal(business.items[0].price, 25);
  assert.equal(business.items[1].price, null);
});

test('builds shareable public activity links using slug and falls back to stable id', () => {
  assert.equal(
    buildPublicActivityShareUrl('https://mantiqatix.github.io/mantiqatiX/', { id: 'business-1', slug: 'coffee-house' }),
    'https://mantiqatix.github.io/mantiqatiX/?activity=coffee-house',
  );
  assert.equal(
    buildPublicActivityShareUrl('https://mantiqatix.github.io/mantiqatiX/?old=1', { id: 'business-2', slug: '' }),
    'https://mantiqatix.github.io/mantiqatiX/?old=1&activity=business-2',
  );
});

test('search text includes published product and service names and descriptions', () => {
  const [business] = mapPublicDirectoryPayload(payload([{
    ...baseBusiness,
    items: [
      { id: 'coffee', status: 'ACTIVE', name_ar: 'قهوة تركي', description: 'بن محوج مطحون', item_type: 'PRODUCT', metadata: { catalog_public: { is_available: true, show_price: false, unit: 'ربع كيلو' } } },
      { id: 'delivery', status: 'ACTIVE', name_ar: 'توصيل للمنازل', description: 'خدمة توصيل سريعة', item_type: 'SERVICE', metadata: { catalog_public: { is_available: true, show_price: false } } },
    ],
    prices: [],
  }]));
  const searchable = buildPublicDirectorySearchText(business);
  assert.match(searchable, /تجاره/);
  assert.match(searchable, /البن والمشروبات/);
  assert.match(searchable, /قهوه تركي/);
  assert.match(searchable, /بن محوج مطحون/);
  assert.match(searchable, /توصيل للمنازل/);
  assert.match(searchable, /خدمه خدمات/);
  assert.match(searchable, /الفرع الرئيسي/);
});

test('matches all normalized search tokens in any order, including branch names', () => {
  const [business] = mapPublicDirectoryPayload(payload([{
    ...baseBusiness,
    items: [
      { id: 'coffee', status: 'ACTIVE', name_ar: 'قهوة تركي', description: 'بن محوج مطحون', item_type: 'PRODUCT', metadata: { catalog_public: { is_available: true, show_price: false } } },
    ],
    prices: [],
  }]));
  assert.equal(matchesPublicDirectorySearch(business, 'الفرع الرئيسي قهوة'), true);
  assert.equal(matchesNormalizedPublicDirectorySearchText(buildPublicDirectorySearchText(business), normalizePublicDirectorySearchText('الفرع الرئيسي قهوة')), true);
  assert.equal(matchesPublicDirectorySearch(business, 'قهوه الرئيسي الفرع'), true);
  assert.equal(matchesPublicDirectorySearch(business, 'صيدليه'), false);
  assert.equal(matchesPublicDirectorySearch(business, '   '), true);
});

test('normalizes Arabic spelling variants, diacritics, tatweel and Arabic-Indic digits for search', () => {
  assert.equal(
    normalizePublicDirectorySearchText('إِتِّصالات ـ القاهرة ١٢٣'),
    normalizePublicDirectorySearchText('اتصالات القاهره 123'),
  );
  assert.equal(
    normalizePublicDirectorySearchText('صيدلية كبرى في المنصورة'),
    normalizePublicDirectorySearchText('صيدليه كبري في المنصوره'),
  );
  assert.equal(normalizePublicDirectorySearchText('تجارة'), normalizePublicDirectorySearchText('تجاره'));
  assert.equal(
    normalizePublicDirectorySearchText('قُرْآنؗ كريم'),
    normalizePublicDirectorySearchText('قران كريم'),
  );
  assert.equal(
    normalizePublicDirectorySearchText('مدرسة کُبرى ۱۲'),
    normalizePublicDirectorySearchText('مدرسه كبري 12'),
  );
});

test('requires the strict read-only response contract', () => {
  assert.throws(() => mapPublicDirectoryPayload({ businesses: [] }), /PUBLIC_DIRECTORY_RESPONSE_INVALID/);
});


test('public Pages launch requires both the launch flag and verified canonical CORS flag', () => {
  assert.equal(isPublicDirectoryLaunchEnabledForConfig({}), false);
  assert.equal(isPublicDirectoryLaunchEnabledForConfig({ launchEnabled: 'true' }), false);
  assert.equal(isPublicDirectoryLaunchEnabledForConfig({ launchEnabled: 'true', corsVerified: 'false' }), false);
  assert.equal(isPublicDirectoryLaunchEnabledForConfig({ launchEnabled: 'TRUE', corsVerified: 'true' }), false);
  assert.equal(isPublicDirectoryLaunchEnabledForConfig({ launchEnabled: 'true', corsVerified: 'true' }), true);
});


test('accepts formatted and Arabic-digit additional public phone numbers while rejecting short values', () => {
  const [business] = mapPublicDirectoryPayload(payload([{
    ...baseBusiness,
    profile: {
      ...baseBusiness.profile,
      additionalContactPhones: ['010 1234-5678', '٠١٠١٢٣٤٥٦٧٨', '+20 (10) 9876-5432', '12345'],
    },
  }]));
  assert.deepEqual(
    business.additionalContactPhones,
    ['010 1234-5678', '٠١٠١٢٣٤٥٦٧٨', '+20 (10) 9876-5432'],
  );
});

test('rejects WhatsApp and map links outside their approved public hosts', () => {
  const [business] = mapPublicDirectoryPayload(payload([{
    ...baseBusiness,
    profile: {
      ...baseBusiness.profile,
      whatsappUrl: 'https://attacker.example/whatsapp',
      google_maps_url: 'https://attacker.example/location',
    },
  }]));
  assert.equal(business.whatsappUrl, '');
  assert.equal(business.mapsUrl, '');
});


test('validates optional price status and effective dates when supplied', () => {
  const invalid = {
    ...baseBusiness,
    prices: [
      { ...baseBusiness.prices[0], status: 'INACTIVE' },
      { ...baseBusiness.prices[0], effective_from: '2027-01-01T00:00:00.000Z' },
      { ...baseBusiness.prices[0], effective_to: '2026-01-01T00:00:00.000Z' },
    ],
  };
  const [business] = mapPublicDirectoryPayload(payload([invalid]), new Date('2026-12-02T00:00:00.000Z'));
  assert.equal(business.items[0].price, null);
});


test('server public-text sanitizer removes contact details from descriptions', () => {
  const raw = 'منتجات AFRICANA NPC للعناية بالشعر.\nللتواصل: 01281369864 — 01092365586\nالبريد: shop@example.com\nWhatsApp https://wa.me/201281369864';
  const safe = sanitizePublicText(raw);
  assert.match(safe, /منتجات AFRICANA NPC للعناية بالشعر/);
  assert.doesNotMatch(safe, /01281369864|01092365586|201281369864|shop@example.com|wa\.me|للتواصل/);
});

test('server public-text sanitizer removes formatted and Arabic-digit phone numbers but keeps ordinary quantities', () => {
  const safe = sanitizePublicText('متاح بوزن 250 جرام وسعة 2 لتر. رقم 010 9236 5586. والاتصال على ٠١٢٨١٣٦٩٨٦٤.');
  assert.match(safe, /250 جرام/);
  assert.match(safe, /2 لتر/);
  assert.doesNotMatch(safe, /010 9236 5586|٠١٢٨١٣٦٩٨٦٤/);
});


test('server public-text sanitizer removes international phone numbers with spacing and punctuation', () => {
  const safe = sanitizePublicText('اتصل: +1 202 555 0199 أو (44) 20-7946-0958 أو 010 9236 5586.');
  assert.doesNotMatch(safe, /202 555 0199|20-7946-0958|010 9236 5586/);
});


test('public GET works without a caller credential and uses a publishable key only when supplied', () => {
  assert.deepEqual(buildPublicDirectoryRequestHeaders(), { Accept: 'application/json' });
  assert.deepEqual(buildPublicDirectoryRequestHeaders(''), { Accept: 'application/json' });
  assert.deepEqual(buildPublicDirectoryRequestHeaders(' sb_publishable_example '), {
    Accept: 'application/json',
    apikey: 'sb_publishable_example',
  });
  assert.equal('Authorization' in buildPublicDirectoryRequestHeaders('sb_publishable_example'), false);
});


test('matches normalized query tokens against a pre-normalized corpus', () => {
  const corpus = normalizePublicDirectorySearchText('قهوة تركي - القاهرة ١٢٣');
  assert.equal(
    matchesNormalizedPublicDirectorySearchText(corpus, normalizePublicDirectorySearchText('القاهره 123 قهوه')),
    true,
  );
  assert.equal(
    matchesNormalizedPublicDirectorySearchText(corpus, normalizePublicDirectorySearchText('القاهره 456')),
    false,
  );
  assert.equal(matchesNormalizedPublicDirectorySearchText(corpus, ''), true);
});
