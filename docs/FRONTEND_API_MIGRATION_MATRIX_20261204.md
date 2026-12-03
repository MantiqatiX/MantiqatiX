# Frontend API Migration Matrix — 2026-12-04

**Repository:** `MantiqatiX/mantiqatiX`  
**Primary branch snapshot:** `main` at `10c78a26383e167a66943da96ff3f9e920b8b465`  
**Historical PR #21 candidate:** closed / not merged; AppContext blob `180c3c8a7b526e9c52889282f831b0a2e3efeca2` (candidate code head `dfb47620a5121ba3eae75b70cee8fd83c95bb47d`)  
**Purpose:** Identify the frontend's remaining dependency on the legacy R7 `/api/*` surface and define a safe Supabase migration order. This is a source inventory and plan, not a claim that the routes are secure, deployed, or functionally migrated. PR #21 was closed without merging; its 54/40 containment state is not present in current main.

## Executive result

A source scan of `src/context/AppContext.tsx` found:

| Snapshot | `fetch` call sites referencing `/api/*` | Distinct HTTP method + route templates |
|---|---:|---:|
| Current main at `aa9d0076` | 66 | 47 |
| Closed PR #21 candidate (not merged) | 54 | 40 |

The seven distinct route templates the closed PR #21 candidate removed from AppContext (but which remain in current main) are `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/production-state`, `POST /api/production-state`, `POST /api/orders`, `POST /api/wallets/transaction`, and `PUT /api/orders/:id/status`. Customer login/logout uses Supabase Auth. Full-state autosave, generic non-DEMO local order creation, browser wallet mutation and local order-status changes are removed. Order creation/status, wallet transactions, package-credit upgrades and free admin ad grants fail closed until authorized Supabase contracts are in place.

A fresh lexical scan of `server.ts` at blob `b0bcce3599d6f2733fe111b1abd7facf00a7612a` found **136 Express route declarations**: GET 48, POST 64, PUT 11, PATCH 6, DELETE 7. An older inventory document records 139 routes from an earlier scan. Use 136 as the current-main source count for this snapshot; neither number is a count of unique user-facing business workflows or a vulnerability count.

The source still contains legacy API calls whose requests are fire-and-forget and whose errors are swallowed with `.catch(() => {})`. Several handlers optimistically update React state before the server has confirmed success. A production adapter must not preserve that behavior for persisted or privileged operations: it must surface server errors and only commit authoritative server responses to the UI.

## Historical containment candidate — PR #21 (closed, not merged)

These were proposed as narrow DEMO/read paths and fail-closed containment, not a general API rewrite. They are not in current main because PR #21 was closed without merging:

| Capability | PR #21 implementation | Boundary |
|---|---|---|
| Customer sign-in / sign-out | Supabase Auth and verified customer membership | Customer role only; merchant and platform admin remain disabled. |
| Public DEMO directory/storefront read | Isolated DEMO Supabase read functions/client | Limited business/catalog card feed; not the nationwide directory/listings contract. |
| Private catalog read | `catalog-admin` with `CATALOG_READ`, verified Auth user and business/branch scope | Read-only integration. Does not authorize general merchant writes. |
| Public DEMO cart order submission | `demo-order-create` Edge Function | Requires authenticated customer and server publication/branch/item/price gates; server calculates total and validates response. |
| DEMO checkout payment | No Paymob or wallet mutation | WhatsApp handoff is optional after server acceptance; no payment is collected. |

The PR removes generic legacy `POST /api/orders`, `POST /api/wallets/transaction` and `PUT /api/orders/:id/status` calls from AppContext. Public DEMO continues to use `demo-order-create`; non-DEMO order creation and wallet transactions now fail closed pending approved server contracts, verified membership and audited pricing/ledger behavior. The Live Operations panel no longer offers local order-status changes until `order-status-update` validates actor, business/branch scope and allowed state transitions. Sector package upgrades, wallet credit-limit changes and free admin ad grants are also disabled until server-authorized atomic transactions exist.

## API route template inventory — current main (47 templates)

The table below lists the 40 templates retained in the closed PR #21 candidate. Current main additionally retains the seven legacy templates listed immediately below; together these make the 47 distinct method/path templates still referenced by current main. Dynamic identifiers are normalized as `:id`, `:businessId`, or `:productId`; query values are represented symbolically.

Compared with Main, seven templates are no longer referenced in AppContext: customer login/logout, full-state production read/write, `POST /api/orders`, `POST /api/wallets/transaction` and `PUT /api/orders/:id/status`.

| Domain | Method + path | Current migration disposition |
|---|---|---|
| Customer auth | `POST /api/auth/login` | Legacy role/password session path remains in main. Do not use as a replacement for Supabase Auth; retire after all roles have verified Supabase membership and server-side authorization. |
| Customer auth | `POST /api/auth/logout` | Legacy server-session logout remains in main; Supabase Auth session lifecycle is the supported identity path. |
| Full-state persistence | `GET /api/production-state` | Legacy R7 full-snapshot load remains in main. Not available on GitHub Pages; do not restore it as an authority source. |
| Full-state persistence | `POST /api/production-state` | Legacy full-state write/commit remains in main. Must remain disabled until a scoped Supabase persistence contract replaces it. |
| Orders | `POST /api/orders` | Legacy client order creation remains in main. It must not be treated as a confirmed order or financial record; replace with the authenticated `order-create` contract. |
| Wallet / finance | `POST /api/wallets/transaction` | Legacy client-computed wallet snapshot transaction remains in main. Must be removed/blocked; only an audited server-side ledger/journal transaction may change balances. |
| Order lifecycle | `PUT /api/orders/:id/status` | Legacy client order-status update remains in main. Replace with actor/business/branch-scoped `order-status-update` and allowed-transition checks. |
| Business records | `POST /api/businesses` | Not migrated. Must derive tenant and actor from verified membership; no caller-asserted role/business scope. |
| Business records | `PUT /api/businesses/:id` | Not migrated. Split profile, approval, location, freeze, subscription and permission changes into separately authorized operations. |
| Business records | `DELETE /api/businesses/:id` | Not migrated. Keep disabled until an owner-scoped deactivation/delete contract and audit trail exist. |
| Product records | `POST /api/products` | Not migrated. Map to approved catalog item create/upsert contract with active business/branch membership. |
| Product records | `PUT /api/products/:id` | Not migrated. Do not accept a complete client-supplied row as trusted state. |
| Product records | `PATCH /api/products/:id/availability` | Not migrated. Use a server-validated item status transition. |
| Product records | `DELETE /api/products/:id` | Not migrated. Prefer audited archive/deactivation; enforce tenant/business/branch scope. |
| Catalog operations | `GET /api/catalog/:businessId` | Read path remains legacy in this AppContext snapshot. PR #21 adds a separate approved private catalog read helper; consolidate callers before removing the old route. |
| Catalog operations | `POST /api/catalog/:businessId/bulk` | Not migrated. Validate every row and reject cross-business item IDs. |
| Catalog operations | `POST /api/catalog/:businessId/import` | Not migrated. Validate format, row limits, taxonomy, branch scope and partial-failure semantics. |
| Catalog operations | `GET /api/catalog/:businessId/export?format={format}` | Not migrated. Require scoped read authorization and an export projection that excludes private fields. |
| Catalog operations | `PATCH /api/catalog/:businessId/categories/rename` | Not migrated. Confirm that category taxonomy is shared or business-scoped before write. |
| Catalog operations | `PATCH /api/catalog/:businessId/bulk-availability` | Not migrated. Server must revalidate every selected item and branch. |
| Catalog operations | `PATCH /api/catalog/:businessId/bulk-price` | Not enabled. The inspected `catalog-admin` contract currently blocks price writes pending its separate release verification; do not bypass with direct table writes. |
| Catalog operations | `POST /api/catalog/:businessId/products/:productId/duplicate` | Not migrated. Server must duplicate only within the authorized business/branch. |
| Subscribers / membership | `POST /api/subscribers` | Not migrated. Must create invitations/memberships via the approved onboarding flow, not client-supplied passwords or roles. |
| Subscribers / membership | `PUT /api/subscribers/:id` | Not migrated. Enforce membership administration rights and target-row scope. |
| Subscribers / membership | `DELETE /api/subscribers/:id` | Not migrated. Require authorized membership revocation and audit. |
| Subscribers / membership | `POST /api/grants` | Not migrated. Treat as privileged platform operation; use a private platform-admin registry check. |
| Platform settings | `PUT /api/settings` | Not migrated. Separate safe public settings from platform-only configuration. |
| Sales | `POST /api/sales` | Not migrated. Sales must be derived from an authorized, server-confirmed order/transaction. |
| Advertising | `POST /api/ads` | Not migrated. Define public-intake versus authenticated advertiser/admin actions separately. |
| Advertising | `PUT /api/ads/:id` | Not migrated. Status/approval and advertiser edit permissions must be separate. |
| Advertising | `DELETE /api/ads/:id` | Not migrated. Require owning advertiser or authorized moderator. |
| Marketing | `POST /api/campaigns` | Not migrated. Map to the existing marketing domain and enforce business ownership. |
| Contact | `POST /api/contact` | Not migrated in this frontend path. A public intake contract needs strict allowlisting, rate limits, abuse protection and server-generated identity/status. |
| Contact | `PUT /api/contact/:id` | Not migrated. Inbox read/reply actions require authorized staff scope. |
| Contact | `DELETE /api/contact/:id` | Not migrated. Require authorized inbox ownership and audit. |
| Subscription requests | `POST /api/subscriptions` | Not migrated. Define a public request contract distinct from paid subscription activation. |
| Subscription requests | `PUT /api/subscriptions/:id` | Not migrated. Approval/activation must be platform-authorized and tied to verified payment state where applicable. |
| Direct messages | `POST /api/messages` | Not migrated. Verify sender identity, recipient visibility and business/customer conversation scope. |
| Direct messages | `PUT /api/messages/:id` | Not migrated. Split reply and read-state operations; enforce participant membership. |
| Direct messages | `DELETE /api/messages/:id` | Not migrated. Enforce participant/moderator scope and retention policy. |
| Promotional signage | `POST /api/signage` | Not migrated. Treat media upload, ownership and publication approval as separate operations. |
| Telemetry configuration | `PUT /api/telemetry-config` | Not migrated. Platform/business scope and secret-free public configuration are required. |
| Marketing telemetry | `POST /api/meta-pixel/events` | Not migrated. Validate event schema and consent; do not accept client-supplied privileged configuration. |
| Notifications | `POST /api/notifications` | Not migrated. Derive sender, recipient and business scope server-side. |
| Bookings | `POST /api/bookings` | Not migrated. Keep legacy write disabled until a validated booking contract, idempotency and abuse controls are tested. |
| Sector stages | `POST /api/stages` | Not migrated. Verify authorized business scope and permitted stage transitions. |
| AI image completion | `POST /api/ai/complete-missing-images` | Not migrated. Must be server-mediated with quotas, provider secrets kept off the client and explicit item ownership. |

## Migration order and acceptance gates

1. **Retire legacy full-state dependency — completed in PR #21.** The AppContext `GET/POST /api/production-state` calls, browser full-snapshot baseline and automatic full-state autosave have been removed; the legacy commit action fails closed and Production is not advertised as official. This is containment, not a replacement data layer. Next, complete the scoped public directory/storefront projections.
2. **Finish public and customer read paths.** Keep the existing isolated DEMO function path separate from Production. For Production, map directory/search to the current `public_directory_listings` contract and storefront to the approved public catalog contract. The DEMO directory helper is not a replacement for nationwide keyset listings.
3. **Complete membership and business scope.** Customer Auth is present in PR #21; implement merchant roles only after the exact active `user_memberships` role, tenant, business, branch and permissions matrix is tested. Platform-admin authority must come from the private registry.
4. **Catalog writes.** Add item create/update/archive/status operations through `catalog-admin` only after positive/negative tenant-business-branch tests. Keep price writes disabled until the separate price-write release gate clears. Never use direct browser table writes to bypass that gate.
5. **Public intake and communications.** Migrate contact, ad/subscription requests, messages, bookings and notifications to narrowly scoped handlers with allowlists, rate/abuse limits, server-derived identities and retention rules.
6. **Orders and fulfilment.** Public DEMO order creation is integrated through `demo-order-create`. The non-DEMO AppContext order handler no longer creates local orders, deducts wallet commission or writes sales from the browser; it fails closed until server-side `order-create`, verified customer/business membership, pricing, status and idempotency contracts are tested.
7. **Finance last.** Migrate sales, commissions and wallets only through audited journal/ledger RPCs or Edge Functions. Never accept browser-computed balances, caller-selected roles or wallet snapshots.
8. **Marketing, telemetry and operations.** Migrate campaigns, signage, stages, pixels and AI image processing only after mapping to existing tables/functions, consent and quotas.

For each route, require: anonymous/invalid token negative tests; customer, owner, staff and platform-admin positive tests only where that role is intended; wrong tenant/business/branch negative tests; row ownership; server-derived identity; idempotency/replay where mutating; and a production build proving privileged keys are absent from browser assets.

## Current production runtime boundary

- The current GitHub Pages workflow builds `src/public-pages.tsx`, which mounts `PublicDirectoryLanding` and lazy-loads the owner catalog portal. It does not mount the full `src/main.tsx` / `src/App.tsx` application.
- GitHub Pages does not host the Express `server.ts` runtime. The source scan finds 136 Express route declarations (GET 48, POST 64, PUT 11, PATCH 6, DELETE 7), but those routes are not available on the static Pages origin.
- The deployed Production Supabase `api` Edge Function is v20 and currently has 9 explicit route patterns: health, brand, current identity, catalog, orders, order-by-ID, payment intents, payment-intent-by-ID, and cash-confirmation.
- Current main `AppContext.tsx` has 66 `fetch()` call sites (65 literal paths plus one dynamic `fetch(url)`), 47 distinct method/path templates, 22 `localStorage.getItem()` calls and 23 `localStorage.setItem()` calls. The dynamic fetch resolves to `GET /api/catalog/:businessId`.
- No Vercel project is linked to `MantiqatiX/mantiqatiX`. The available `mnti-demo` Vercel project is linked to the separate `MantiqatiX/Manty` repository and is not a Production deployment for this repository.

The current Pages public directory is live; this does not make the full multi-role application or the legacy `/api/*` surface live. Keep all unsupported write operations disabled and do not treat optimistic browser state as persisted Production data.

## Evidence and limitations

- Main source snapshot: `src/context/AppContext.tsx` blob `aa9d007600d46f1d44242c5cc579da43aab9518a`; `server.ts` blob `b0bcce3599d6f2733fe111b1abd7facf00a7612a`; Production Edge API `supabase/functions/api/index.ts` blob `8ba5c52c4a68e0d6246941cf5974b5be78c1bd38`.
- Closed PR #21 candidate AppContext snapshot: blob `180c3c8a7b526e9c52889282f831b0a2e3efeca2`; latest branch head `dfb47620a5121ba3eae75b70cee8fd83c95bb47d`. It was not merged and must not be represented as current production code.
- Existing R7 security inventory: `docs/R7_API_SECURITY_INVENTORY_20261201.md`; it is an earlier static review and must be kept as historical evidence. Its 139 declaration count is superseded for this current-main snapshot by the fresh 136 count recorded above.
- Existing integration map: `docs/MANTY_SUPABASE_INTEGRATION_MAP_20261201.md`; read its Edge Function behavior and price-write restriction before implementing adapters.
- This matrix scans the central `AppContext.tsx` API call sites. It does not claim a whole-repository call-site audit, successful endpoint runtime tests, a live Preview acceptance test, or a Production release.
- No Supabase Production data/schema/Auth/RLS/Storage/Edge Function, Vercel Production deployment, payment, wallet, settlement, or customer/business record was changed while preparing this inventory.

**Release status:** `FRONTEND_API_INVENTORY=IMPLEMENTED / SOURCE ONLY`  
`API_MIGRATION=IN PROGRESS`  
`FULL_PRODUCTION=BLOCKED / NOT CERTIFIED`



Previously validated wallet/admin-ad code head `37faf80adee20041f42f6172eec7004e698cf895` passed:
- Source Verification #172: source safety PASS, 173/173 tests, TypeScript PASS, Vite build PASS.
- GitHub Pages #91: source safety PASS, case-insensitive Pages paths PASS, TypeScript PASS, Pages build PASS, public bundle verifier PASS.
- PR-only artifact upload/deploy steps were skipped; no live site deployment occurred.

The fresh AppContext scan after status-update retirement is 54 `/api/*` fetch call sites / 40 distinct method-path templates. Compared with Main, seven templates were removed: customer login/logout, full-state production read/write, generic legacy order creation, direct wallet transaction POST and order-status PUT.

Public DEMO order creation remains server-authoritative through `demo-order-create`; non-DEMO order creation fails closed pending a reviewed `order-create` integration. Wallet operations fail closed in the AppContext service, and there are no direct `setWallets` / `setWalletTransactions` calls. WalletModal no longer calls the legacy browser Paymob-intention endpoint and labels cached balances/history as local preview data.

Sector-package upgrade and credit-limit updates are blocked pending an atomic server-side business/ledger operation. Free admin ad grants and the AdminQuickAction local subscriber-balance debit/advertisement approval flow are also blocked until one authorized server transaction can record the financial journal and ad approval together.

The 40 remaining method/path templates still require

No Production Supabase data/schema/Auth/RLS/Storage/Edge Functions, Vercel Production deployment, payments, wallets, settlements or customer/business financial records were changed.

## Latest order-status containment cross-check — 2026-12-02

The AppContext `updateLiveOrderStatus` handler now returns an explicit failure and does not call the retired legacy PUT endpoint or mutate local order status. Live Operations no longer shows "start preparing", "out for delivery" or "delivered" buttons until a verified `order-status-update` contract enforces actor role, business/branch ownership and allowed state transitions.

Current matrix count is 54 API fetch call sites / 40 unique method-path templates. AppContext blob: `180c3c8a7b526e9c52889282f831b0a2e3efeca2`; exact source code head under CI: `e4a336af613e0065626f8a3748789001e41f7c37`. The preceding code head `37faf80...` passed Source Verification #172 and Pages #91; the additional order-status change is awaiting exact-head CI. No live website deployment occurred.
