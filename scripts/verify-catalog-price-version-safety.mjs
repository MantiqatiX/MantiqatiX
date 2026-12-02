import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261202232634_catalog_price_scope_version_lock.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const client = await readFile(new URL("../src/lib/catalogAdminClient.ts", import.meta.url), "utf8");
const portal = await readFile(new URL("../src/components/public/PublicOwnerPortal.tsx", import.meta.url), "utf8");

assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS catalog_item_prices_scope_version_uidx/, "price version scope must have a unique index");
assert.match(migration, /catalog_item_id,\s*\(COALESCE\(branch_id, ''::character varying\)\),\s*version/s, "unique key must cover item, branch and version");
const lockAt = migration.indexOf("pg_advisory_xact_lock");
const versionAt = migration.indexOf("SELECT coalesce(max(version), 0) + 1");
assert.ok(lockAt >= 0 && versionAt > lockAt, "version allocation must happen after a transaction-scoped item/branch lock");
assert.match(migration, /hashtextextended\(p_catalog_item_id::text \|\| '\|' \|\| coalesce\(p_branch_id, ''\), 0\)/, "lock key must be scoped to the item and branch");
assert.match(migration, /CATALOG_ITEM_BRANCH_MISMATCH/, "branch-owned items must not be priced under another branch");
assert.match(migration, /auth\.uid\(\) IS NULL/, "price RPC must require a signed-in user");
assert.match(migration, /CATALOG_WRITE_FORBIDDEN/, "price RPC must enforce membership authorization");

assert.doesNotMatch(edge, /CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED|RC486_PRODUCTION_VERIFICATION_REQUIRED/, "legacy blanket price write gate must be removed after migration verification");
const legacyCombinedGuardStart = edge.indexOf('if (action === "ITEM_PRICE_UPSERT")');
assert.notEqual(legacyCombinedGuardStart, -1, "legacy combined item-and-price action must have an explicit guard");
const legacyCombinedGuard = edge.slice(legacyCombinedGuardStart, legacyCombinedGuardStart + 260);
assert.match(legacyCombinedGuard, /CATALOG_ITEM_AND_PRICE_UPSERT_DISABLED/, "legacy combined item-and-price updates must remain closed until metadata preservation is verified");
assert.match(edge, /"PRICE_UPSERT"/, "existing-item price updates must remain in the catalog mutation allowlist");
const priceActionStart = edge.indexOf('if (action === "PRICE_UPSERT")');
assert.notEqual(priceActionStart, -1, "authenticated edge function must handle price updates");
const priceAction = edge.slice(priceActionStart, edge.indexOf('if (action === "SETTINGS_UPSERT")', priceActionStart));
assert.match(priceAction, /userClient\.rpc\("upsert_catalog_price_backend"/, "edge function must call the protected pricing RPC");
assert.match(edge, /action === "PRICE_UPSERT" && !isUuid\(body\.catalogItemId\)/, "edge function must validate the item ID");

const clientStart = client.indexOf("export async function saveOwnerCatalogItemPrice");
assert.notEqual(clientStart, -1, "owner portal must expose a price update client");
const clientEnd = client.indexOf("export async function setOwnerCatalogItemStatus", clientStart);
const priceClient = client.slice(clientStart, clientEnd);
assert.match(priceClient, /action: 'PRICE_UPSERT'/, "client must use the authenticated edge action");
assert.match(priceClient, /if \(!workspace\.branchId\) throw new Error\('BRANCH_REQUIRED'\)/, "price edits must require a selected branch");
assert.match(priceClient, /branchId: workspace\.branchId,/, "client must scope price writes to the selected branch");
assert.match(priceClient, /currency: 'EGP'/, "client must use the currently configured production currency");
assert.doesNotMatch(priceClient, /show_price|catalog_public/, "saving a price must not change public price-visibility consent/settings");

assert.match(portal, /handleSaveItemPrice/, "owner portal must expose price-save handling");
assert.match(portal, /type="number" min="0" step="0\.01"/, "price input must reject negative values");
assert.doesNotMatch(portal, /editCurrency/, "owner portal must not expose unconfigured currencies");
assert.match(portal, /العملة الحالية: جنيه مصري \(EGP\)/, "owner portal must show the production currency");
assert.match(portal, /اختر فرعًا نشطًا قبل تعديل السعر/, "owner portal must require a selected branch");
assert.match(portal, /تعديل السعر يخص هذا الفرع فقط ولا يفعّل عرضه للجمهور\. تظل صلاحية إظهار السعر كما هي\./, "price editor must keep the price private unless separate public consent is enabled");

console.log("CATALOG_PRICE_SAFETY=PASS; per-item/branch serialization, unique versions, branch ownership, authenticated pricing RPC, and visibility remains unchanged");
