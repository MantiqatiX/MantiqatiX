import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isMissingOrBrokenImageUrl,
  selectBestAiCompletedImageForProduct,
  selectBestAiCompletedImagesForBusiness,
  completeAllMissingImagesWithAi,
  generateAiSmartSvgDataUri,
} from './aiImageCompletionEngine';
import { INITIAL_BUSINESSES, INITIAL_PRODUCTS } from '../data/seedData';

test('AI Image Completion Engine detects missing, placeholder, and broken 404 URLs', () => {
  assert.equal(isMissingOrBrokenImageUrl(''), true);
  assert.equal(isMissingOrBrokenImageUrl(null), true);
  assert.equal(
    isMissingOrBrokenImageUrl('https://images.unsplash.com/photo-1550572017-ed240d046903?w=600&auto=format&fit=crop&q=80'),
    true
  );
  assert.equal(
    isMissingOrBrokenImageUrl('/assets/ai-generated/vitamins_zinc_supplement_1794273527497.jpg'),
    false
  );
});

test('selectBestAiCompletedImageForProduct assigns AI-generated local assets to matching products without images', () => {
  const vitaminProd = selectBestAiCompletedImageForProduct(
    { name: 'فيتامين سي وزنك للمناعة', category: 'مكملات', imageUrl: '' },
    'healthcare'
  );
  assert.equal(vitaminProd.wasCompletedByAi, true);
  assert.equal(vitaminProd.imageUrl, '/assets/ai-generated/vitamins_zinc_supplement_1794273527497.jpg');

  const posProd = selectBestAiCompletedImageForProduct(
    { name: 'سيستم كاشير ونقاط بيع POS', category: 'برمجيات', imageUrl: '' },
    'technology_software'
  );
  assert.equal(posProd.wasCompletedByAi, true);
  assert.equal(posProd.imageUrl, '/assets/ai-generated/cloud_pos_cashier_system_1794273529009.jpg');
});

test('selectBestAiCompletedImagesForBusiness completes missing logo and cover URLs', () => {
  const res = selectBestAiCompletedImagesForBusiness({
    id: 'biz_test_new',
    name: 'مطعم النيل الجديد',
    functionalGroupId: 'dining',
    logoUrl: '',
    coverUrl: '',
  });
  assert.equal(res.wasLogoCompleted, true);
  assert.equal(res.wasCoverCompleted, true);
  assert.ok(res.logoUrl.length > 10);
  assert.ok(res.coverUrl.length > 10);
});

test('completeAllMissingImagesWithAi guarantees 100% of businesses and products have valid non-broken images', () => {
  const result = completeAllMissingImagesWithAi(INITIAL_BUSINESSES, INITIAL_PRODUCTS);
  assert.equal(result.businesses.length, INITIAL_BUSINESSES.length);
  assert.equal(result.products.length, INITIAL_PRODUCTS.length);

  for (const biz of result.businesses) {
    assert.equal(isMissingOrBrokenImageUrl(biz.logoUrl), false, `Business ${biz.id} logo should be valid`);
    assert.equal(isMissingOrBrokenImageUrl(biz.coverUrl), false, `Business ${biz.id} cover should be valid`);
  }
  for (const prod of result.products) {
    assert.equal(isMissingOrBrokenImageUrl(prod.imageUrl), false, `Product ${prod.id} image should be valid`);
  }

  const svgUri = generateAiSmartSvgDataUri({ title: 'اختبار ذكاء اصطناعي', sectorId: 'dining', kind: 'product' });
  assert.ok(svgUri.startsWith('data:image/svg+xml;utf8,'));
});
