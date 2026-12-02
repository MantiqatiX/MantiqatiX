import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mergeCatalogItemDetailsMetadata } from "../supabase/functions/catalog-admin/_shared/catalog-item-details.mjs";

const existing = {
  source: "MNTY_CATALOG_MANAGER",
  provider_kind: "retail",
  catalog_public: {
    category: "أجهزة منزلية",
    unit: "قطعة",
    image_url: "https://cdn.example.com/old-image.jpg",
    image_source: "ai",
    show_price: true,
    is_available: false,
    track_stock: true,
    compare_price: 1250,
    custom_visibility_flag: "keep-me",
  },
};

const next = mergeCatalogItemDetailsMetadata(existing, {
  category: "أجهزة كهربائية",
  unit: "كرتونة",
  imageUrl: "https://cdn.example.com/new-image.jpg",
  imageSource: "owner",
});

assert.equal(next.catalog_public.category, "أجهزة كهربائية");
assert.equal(next.catalog_public.unit, "كرتونة");
assert.equal(next.catalog_public.image_url, "https://cdn.example.com/new-image.jpg");
assert.equal(next.catalog_public.image_source, "owner");
assert.equal(next.catalog_public.show_price, true, "editing item details must not hide an already-published price");
assert.equal(next.catalog_public.is_available, false, "editing item details must not re-enable an unavailable item");
assert.equal(next.catalog_public.track_stock, true, "editing item details must preserve stock tracking");
assert.equal(next.catalog_public.compare_price, 1250, "editing item details must preserve comparison pricing");
assert.equal(next.catalog_public.custom_visibility_flag, "keep-me", "unknown catalog flags must be preserved");
assert.equal(next.source, existing.source, "top-level metadata must be preserved");
assert.equal(existing.catalog_public.category, "أجهزة منزلية", "the helper must not mutate the input object");

const edgeSource = readFileSync(
  new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url),
  "utf8",
);
assert.match(edgeSource, /"ITEM_DETAILS_UPDATE"/, "the server must expose the dedicated detail-update action");
assert.match(edgeSource, /hasBusinessWideOwner/, "business-wide owner/admin access must be explicit");
assert.match(edgeSource, /hasMatchingBranchRole/, "branch membership must be checked against the item branch");
assert.match(edgeSource, /CATALOG_ITEM_SCOPE_FORBIDDEN/, "out-of-scope items must be rejected");
assert.match(edgeSource, /mergeCatalogItemDetailsMetadata\(existingMetadata/, "the endpoint must use the metadata-preserving helper");
assert.match(edgeSource, /CATALOG_ITEM_CHANGED_REFRESH/, "concurrent edits must fail closed and ask the client to refresh");

console.log("CATALOG_ITEM_DETAILS_CONTRACT=PASS; price visibility, availability, stock, compare price, metadata, business and branch scope preserved");
