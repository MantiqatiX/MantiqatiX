import assert from 'node:assert/strict';
import test from 'node:test';
import { assertCatalogMutationScope } from './catalogAdminPolicy';

const writable = {
  tenantId: 'tenant-1',
  businessId: 'business-1',
  canManageCatalog: true,
};

test('allows a complete writable business scope', () => {
  assert.doesNotThrow(() => assertCatalogMutationScope(writable));
});

test('blocks a read-only workspace', () => {
  assert.throws(
    () => assertCatalogMutationScope({ ...writable, canManageCatalog: false }),
    /CATALOG_READ_ONLY/,
  );
});

test('blocks missing tenant or business scope', () => {
  assert.throws(
    () => assertCatalogMutationScope({ ...writable, tenantId: ' ' }),
    /CATALOG_SCOPE_REQUIRED/,
  );
  assert.throws(
    () => assertCatalogMutationScope({ ...writable, businessId: '' }),
    /CATALOG_SCOPE_REQUIRED/,
  );
});

test('requires an item identifier for item mutations', () => {
  assert.throws(() => assertCatalogMutationScope(writable, ''), /INVALID_CATALOG_ITEM_ID/);
  assert.throws(() => assertCatalogMutationScope(writable, '   '), /INVALID_CATALOG_ITEM_ID/);
  assert.doesNotThrow(() => assertCatalogMutationScope(writable, 'item-1'));
});
