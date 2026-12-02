import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261202232634_catalog_price_scope_version_lock.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const client = await readFile(new URL("../src/lib/catalogAdminClient.ts", import.meta.url), "utf8");
const portal = await readFile(new URL("../src/components/public/PublicOwnerPortal.tsx", import.meta.url), "utf8");

assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS catalog_item_prices_scope_version_uidx/i, "price versions must have a database unique index");
assert.match(migration, /catalog_item_id[\s\S]*COALESCE\(branch_id, ''::character varying\)[\s\S]*version/i, "the unique key must cover item, global-or-branch scope, and version");
const lockAt = migration.indexOf("pg_advisory_xact_lock");
const maxAt = migration.indexOf("SELECT coalesce(max(version), 0) + 1");
const insertAt = migration.indexOf("INSERT INTO public.catalog_item_prices");
assert.ok(lockAt >= 0 && lockAt < maxAt && maxAt < insertAt, "the transaction lock must be acquired before reading the next version and inserting it");
assert.match(migration, /hashtextextended\(p_catalog_item_id::text \|\| '\|' \|\| coalesce\(p_branch_id, ''\), 0\)/, "the lock key must be scoped to the item and branch");
assert.match(migration, /m\.user_id = auth\.uid\(\)/, "the price RPC must retain authenticated membership checks");
assert.match(migration, /CATALOG_ITEM_BRANCH_MISMATCH/, "branch-owned items must remain bound to their branch");

assert.doesNotMatch(edge, /CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED/, "the old price write kill switch must be removed only with the database guard in place");
const priceActionStart = edge.indexOf('if (action === "PRICE_UPSERT")');
assert.notEqual(priceActionStart, -1, "the Edge Function must expose PRICE_UPSERT");
const priceActionEnd = edge.indexOf('if (action === "SETTINGS_UPSERT")', priceActionStart);
assert.ok(priceActionEnd > priceActionStart, "the price action must have a bounded handler");
assert.match(edge.slice(priceActionStart, priceActionEnd), /rpc\("upsert_catalog_price_backend"/, "price edits must use the locked SECURITY DEFINER RPC");
assert.match(edge, /"PRICE_UPSERT"/, "price edits must pass the central mutation permission guard");

assert.match(client, /export async function updateOwnerCatalogItemPrice/, "the owner client must implement the price update");
const priceClientStart = client.indexOf("export async function updateOwnerCatalogItemPrice");
const priceClientEnd = client.indexOf("export async function setOwnerCatalogItemStatus", priceClientStart);
const priceClient = client.slice(priceClientStart, priceClientEnd);
assert.match(priceClient, /action: 'PRICE_UPSERT'/, "the owner client must use the dedicated price action");
assert.match(priceClient, /branchId: workspace\.branchId/, "the owner client must scope writes to the selected branch");
assert.match(priceClient, /Number\.isFinite\(unitPrice\)/, "the owner client must reject invalid numeric prices");
assert.match(priceClient, /currency: 'EGP'/, "the owner client must use the current production catalog currency");

assert.match(portal, /updateOwnerCatalogItemPrice/, "the owner portal must call the price update client");
assert.match(portal, /تعديل السعر/, "the owner portal must expose a price edit action");
assert.match(portal, /السعر الجديد للفرع المحدد/, "the user must be told the price applies to the selected branch");
assert.match(portal, /لا يتغير سعر فرع آخر أو صلاحية إظهار السعر للعامة/, "price edits must not imply changes to other branches or public price consent");
assert.match(portal, /العملة: جنيه مصري \(EGP\)/, "the portal must show the currently configured production currency rather than inventing a selectable one");

console.log("CATALOG_PRICE_WRITE_SAFETY=PASS; unique item/branch/version index; transaction lock; authenticated branch-scoped RPC; UI validation; pricing visibility preserved");
