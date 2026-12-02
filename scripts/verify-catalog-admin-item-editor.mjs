import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const client = await readFile(new URL("../src/lib/catalogAdminClient.ts", import.meta.url), "utf8");
const portal = await readFile(new URL("../src/components/public/PublicOwnerPortal.tsx", import.meta.url), "utf8");

const actionStart = edge.indexOf('if (action === "ITEM_DETAILS_UPDATE")');
assert.notEqual(actionStart, -1, "catalog-admin must expose ITEM_DETAILS_UPDATE");
const nextAction = edge.indexOf('if (action === "WAREHOUSE_CREATE")', actionStart);
assert.notEqual(nextAction, -1, "ITEM_DETAILS_UPDATE must have a bounded action handler");
const action = edge.slice(actionStart, nextAction);
const bearerGuard = edge.indexOf('if (!auth.startsWith("Bearer "))');
const catalogWriteGuard = edge.indexOf('if (!scopedPlatformMembership && mutationActions.has(action)');
assert.ok(bearerGuard >= 0 && bearerGuard < actionStart, "item edits must run only after bearer-token verification");
assert.ok(catalogWriteGuard >= 0 && catalogWriteGuard < actionStart, "item edits must pass the centralized catalog-write permission guard");

assert.match(edge, /"ITEM_DETAILS_UPDATE"/, "item details updates must be included in the server mutation allowlist");
assert.match(action, /isUuid\(body\.catalogItemId\)/, "item IDs must be UUID-validated");
assert.match(action, /BRANCH_REQUIRED/, "item edits must require a selected branch");
assert.match(action, /businessMemberships\.some\(\(membership: any\) => !membership\.branch_id\)/, "branch-wide item access must be derived from an active business-wide membership");
assert.match(action, /itemBranchId !== branchId/, "branch-scoped users must not edit another branch's items");
assert.match(action, /itemBranchId === null && !hasBusinessWideMembership/, "branch-scoped users must not edit shared items");
assert.match(action, /\.eq\("tenant_id", tenantId\)/, "updates must remain tenant-scoped");
assert.match(action, /\.eq\("business_id", businessId\)/, "updates must remain business-scoped");
assert.match(action, /\.select\("id,name_ar,item_type,description,sku,status,updated_at"\)/, "only the edited item projection should be returned");
assert.doesNotMatch(action, /catalog_item_prices|unit_price|metadata\s*:/, "item details edits must not modify prices or public metadata");

assert.match(client, /action: 'ITEM_DETAILS_UPDATE'/, "browser client must call the authenticated item update action");
assert.match(portal, /updateOwnerCatalogItemDetails/, "owner portal must use the dedicated update client");
assert.match(portal, /editingItemId === item\.id/, "owner portal must provide an inline item editor");
assert.match(edge, /CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED/, "catalog price writes must remain fail-closed until their separate race-safety gate is met");

console.log("OWNER_CATALOG_ITEM_EDITOR_CONTRACT=PASS; authenticated membership; tenant/business/branch isolation; no price or public-metadata writes");
