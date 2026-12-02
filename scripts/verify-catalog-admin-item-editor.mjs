import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const client = await readFile(new URL("../src/lib/catalogAdminClient.ts", import.meta.url), "utf8");
const portal = await readFile(new URL("../src/components/public/PublicOwnerPortal.tsx", import.meta.url), "utf8");

const actionStart = edge.indexOf('if (action === "ITEM_DETAILS_UPDATE")');
assert.notEqual(actionStart, -1, "catalog-admin must expose ITEM_DETAILS_UPDATE");
const nextAction = edge.indexOf('if (action === "ITEM_UPSERT")', actionStart);
assert.notEqual(nextAction, -1, "ITEM_DETAILS_UPDATE must have a bounded action handler");
const action = edge.slice(actionStart, nextAction);
const bearerGuard = edge.indexOf('if (!auth.startsWith("Bearer "))');
const catalogWriteGuard = edge.indexOf('if (!scopedPlatformMembership && mutationActions.has(action)');
assert.ok(bearerGuard >= 0 && bearerGuard < actionStart, "item edits must run only after bearer-token verification");
assert.ok(catalogWriteGuard >= 0 && catalogWriteGuard < actionStart, "item edits must pass the centralized catalog-write permission guard");
assert.match(action, /hasBusinessWideOwner/, "business-wide owner/admin access must be explicit");
assert.match(action, /hasMatchingBranchRole/, "branch membership must match the item's branch");
assert.match(action, /CATALOG_ITEM_SCOPE_FORBIDDEN/, "out-of-scope items must be rejected");
assert.match(action, /mergeCatalogItemDetailsMetadata\(existingMetadata/, "the endpoint must preserve existing public metadata");
assert.match(action, /updated_at/, "the endpoint must reject stale concurrent writes");
assert.match(action, /CATALOG_ITEM_CHANGED_REFRESH/, "stale concurrent writes must fail closed");
assert.doesNotMatch(action, /catalog_item_prices|unit_price/, "item detail edits must not create or update price rows");
assert.doesNotMatch(edge, /CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED/, "price writes are enabled only through the verified version-lock migration");

assert.match(client, /action: 'ITEM_DETAILS_UPDATE'/, "browser client must call the dedicated authenticated action");
assert.match(portal, /updateOwnerCatalogItem/, "owner portal must call the catalog item edit client");
assert.match(portal, /editingItemId === item\.id/, "owner portal must display the inline editor");

console.log("OWNER_CATALOG_ITEM_EDITOR_CONTRACT=PASS; JWT and write-role checks; branch scope; CAS; public metadata preservation; no price writes");
