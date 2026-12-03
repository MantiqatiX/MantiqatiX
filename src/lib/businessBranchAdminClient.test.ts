import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBranchCoordinates } from './businessBranchAdminClient';

test('accepts valid numeric and string branch coordinates', () => {
  assert.deepEqual(normalizeBranchCoordinates('30.0444', '31.2357'), {
    latitude: 30.0444,
    longitude: 31.2357,
  });
  assert.deepEqual(normalizeBranchCoordinates(-90, 180), { latitude: -90, longitude: 180 });
});

test('rejects missing or partially supplied branch coordinates', () => {
  assert.throws(() => normalizeBranchCoordinates('', ''), /BRANCH_COORDINATES_REQUIRED/);
  assert.throws(() => normalizeBranchCoordinates('30.0', ''), /BRANCH_COORDINATES_REQUIRED/);
  assert.throws(() => normalizeBranchCoordinates(null, 31), /BRANCH_COORDINATES_REQUIRED/);
  assert.throws(() => normalizeBranchCoordinates(false, 31), /BRANCH_COORDINATES_REQUIRED/);
  assert.throws(() => normalizeBranchCoordinates({ value: 30 }, 31), /BRANCH_COORDINATES_REQUIRED/);
});

test('rejects non-finite and out-of-range branch coordinates', () => {
  assert.throws(() => normalizeBranchCoordinates('NaN', 31), /INVALID_LATITUDE/);
  assert.throws(() => normalizeBranchCoordinates(91, 31), /INVALID_LATITUDE/);
  assert.throws(() => normalizeBranchCoordinates(30, 181), /INVALID_LONGITUDE/);
});
