import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRouteDistanceArabic,
  formatRouteDurationArabic,
  isQuotaExceededError,
  computeMapBoundsForCoordinates,
  buildGoogleMapsDirectionsUrl,
} from './googleMapsHelpers';

test('formatRouteDistanceArabic formats meters and kilometers cleanly in Arabic', () => {
  assert.equal(formatRouteDistanceArabic(0), 'أقل من 100 متر');
  assert.equal(formatRouteDistanceArabic(450), '450 متر');
  assert.equal(formatRouteDistanceArabic(1250), '1.3 كم');
  assert.equal(formatRouteDistanceArabic(142600), '143 كم');
});

test('formatRouteDurationArabic formats minutes and hours cleanly in Arabic', () => {
  assert.equal(formatRouteDurationArabic(0), 'أقل من دقيقة');
  assert.equal(formatRouteDurationArabic(15 * 60000), '15 دقيقة');
  assert.equal(formatRouteDurationArabic(60 * 60000), 'ساعة');
  assert.equal(formatRouteDurationArabic(120 * 60000), 'ساعتان');
  assert.equal(formatRouteDurationArabic(95 * 60000), 'ساعة و 35 دقيقة');
  assert.equal(formatRouteDurationArabic(190 * 60000), '3 ساعات و 10 دقيقة');
});

test('isQuotaExceededError detects real quota errors without false positives on empty results', () => {
  assert.equal(isQuotaExceededError({ status: 429 }), true);
  assert.equal(isQuotaExceededError({ error: { status: 'RESOURCE_EXHAUSTED' } }), true);
  assert.equal(isQuotaExceededError({ status: 'OVER_QUERY_LIMIT' }), true);
  assert.equal(isQuotaExceededError(new Error('OverQuotaMapError: quota reached')), true);
  assert.equal(isQuotaExceededError(new Error('QuotaExceededError')), true);

  // Must NOT false-positive on normal empty results or network issues
  assert.equal(isQuotaExceededError({ status: 'ZERO_RESULTS' }), false);
  assert.equal(isQuotaExceededError({ status: 404 }), false);
  assert.equal(isQuotaExceededError(new Error('Network offline')), false);
  assert.equal(isQuotaExceededError(null), false);
});

test('computeMapBoundsForCoordinates calculates padded bounds for multiple or single points', () => {
  assert.equal(computeMapBoundsForCoordinates([]), null);

  const single = computeMapBoundsForCoordinates([{ lat: 31.04, lng: 31.37 }]);
  assert.ok(single);
  assert.ok(single.north > 31.04 && single.south < 31.04);
  assert.ok(single.east > 31.37 && single.west < 31.37);

  const multi = computeMapBoundsForCoordinates([
    { lat: 30.0444, lng: 31.2357 },
    { lat: 31.2001, lng: 29.9187 },
  ]);
  assert.deepEqual(multi, {
    north: 31.2001,
    south: 30.0444,
    east: 31.2357,
    west: 29.9187,
  });
});

test('buildGoogleMapsDirectionsUrl generates valid directions URLs with optional origin', () => {
  const withoutOrigin = buildGoogleMapsDirectionsUrl({ lat: 31.0444, lng: 31.3596 });
  assert.ok(withoutOrigin.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(withoutOrigin.includes('destination=31.0444%2C31.3596'));
  assert.ok(withoutOrigin.includes('travelmode=driving'));
  assert.ok(!withoutOrigin.includes('origin='));

  const withOrigin = buildGoogleMapsDirectionsUrl(
    { lat: 31.0444, lng: 31.3596 },
    { lat: 30.0444, lng: 31.2357 },
    'walking'
  );
  assert.ok(withOrigin.includes('origin=30.0444%2C31.2357'));
  assert.ok(withOrigin.includes('travelmode=walking'));
});
