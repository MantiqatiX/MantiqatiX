# R7 API Security Inventory — 2026-12-01

**Repository:** `MantiqatiX/mantiqatiX`  
**Reviewed source:** `server.ts` at `main` before this report was added (`036f30b6d1eb494eb0bfb57d45f119fefb4c7c45`).  
**Scope:** Static review of Express route declarations and selected high-impact handlers. No live endpoint was exercised and no Production data was read or changed.

## Decision

`FULL_PLATFORM_GATE=BLOCKED / NOT CERTIFIED`.

The legacy R7 Express server must remain development/AI Studio-preview only. It must not be allowed to serve Production traffic until its API authorization model and data layer are replaced by the current Supabase-authoritative contracts and the route tests pass. An explicit startup block is being added in this work branch.

## Inventory method and limits

A static scan of `app.get/post/put/patch/delete` declarations found:

| Method | Routes |
|---|---:|
| GET | 49 |
| POST | 66 |
| PUT | 11 |
| PATCH | 6 |
| DELETE | 7 |
| **Total** | **139** |

Of 90 mutating route declarations, 80 route blocks contain a call to `writeProductionDb()`. A lightweight marker scan found 69 mutating routes without an obvious handler-level session/authorization marker from the reviewed set (`authorizeCatalogMutation`, session extraction/verification, optional auth, CSRF, or Paymob webhook signature verification).

These figures are triage indicators, **not a formal vulnerability count**. The scan is lexical, can miss helper-based protections, and does not decide whether a public intake route is intentionally anonymous. Each route still needs a dedicated decision, explicit authorization contract, and positive/negative runtime tests. Product update routes, for example, delegate to a shared helper and must be reviewed through that helper rather than judged only by the route declaration.

## Confirmed high-priority source findings

| Priority | Route(s) | Source observation | Required remediation |
|---|---|---|---|
| P0 | `GET /api/production-state` | Returns the complete local production snapshot in the response, with no authentication check in the handler. | Remove the full-state endpoint; expose only scoped, minimal, authorized projections. |
| P0 | `POST /api/production-state`, `POST /api/production/commit-all` | Accept caller-supplied state and persist it to the local JSON store; no authentication/role check appears in the handler. | Retire full-state writes. Use individually authorized, audited business operations through server-side APIs/RPCs. |
| P0 | `POST /api/auth/session-token` | Issues a signed token from request-supplied `userId`, `role`, and `businessId`; the default role is `super_admin`. No credential verification is performed in this handler. | Delete this issuance path. Only verified authentication may create a session; role and business scope must be derived server-side. |
| P0 | `POST /api/finance/audited-transaction` | Accepts caller-supplied actor ID/role and wallet transaction fields; defaults actor role to `super_admin`; no session validation appears in the handler. | Move to a server-authorized financial RPC/Edge Function; derive actor from a verified token, enforce wallet/tenant scope and idempotency. |
| P0 | `POST /api/wallets/transaction` | Accepts a complete `updatedWallet` and `transaction` from the request and persists them. | Remove client-supplied balance writes; use the central financial journal and server-side authorization only. |
| P0 | `POST /api/backups/import`, `POST /api/production/rollback` | Imports or restores a complete snapshot and writes the local database; the reviewed handlers do not show an authenticated super-admin check. | Disable until an operator-only, audited, integrity-checked restore/rollback workflow is designed and tested. |
| P0 | `POST /api/auth/recover` | Looks up an account by identifier and accepts a new password in the request without proof of account possession/verified recovery token in the reviewed handler. | Replace with verified Supabase Auth recovery flow; never set a password from identifier-only input. |
| P0 | `POST /api/auth/login` | Contains hard-coded fallback admin password logic in addition to the configured password. | Remove fallback credentials; use Supabase Auth and verified platform-admin authorization. |
| P1 | `GET /api/subscribers`, `GET /api/customers`, `GET /api/messages`, `GET /api/contact`, `GET /api/orders`, `GET /api/wallets`, `GET /api/payments/history`, `GET /api/security/audit-logs`, `GET /api/merchant-hub` | Return records that may include customer, merchant, message, contact, order, payment, wallet, or audit data without a handler-level identity/scope check in the reviewed route. | Require verified identity and row-level business/tenant ownership; return minimized projections only. |
| P1 | `POST /api/businesses`, `PUT /api/businesses/:id`, `POST/PUT/DELETE /api/subscribers`, `POST /api/sales`, `POST /api/orders`, `PUT /api/orders/:id/status`, `POST /api/billing/run-sweep`, `PUT /api/settings` | Mutate business, subscriber, sales, order, billing, or platform settings state without an obvious route-level identity/role guard in the handler. | Bind each operation to verified actor, tenant/business/branch scope, allowed state transitions, audit and idempotency. |
| P1 | `POST /api/mantygo/requests`, `POST /api/mantygo/requests/:id/bids/:bidId/counter`, `POST /api/mantygo/requests/:id/bids/:bidId/accept`, `PATCH /api/mantygo/requests/:id/status`, `POST /api/mantygo/requests/:id/review`, `POST /api/mantygo/channels` | Negotiation, bidding, acceptance, review, status and channel mutations require actor identity and request/business ownership checks; those checks were not evident in the handlers reviewed. | Port to the current MantiGO server contracts with explicit customer/provider identity, scope, allowed transitions and audit tests. |

The public Paymob webhook route is a separate class: it must be reviewed through its signature-verification and replay/idempotency logic, not treated as a normal user-session route.

## Middleware observation

The inspected `app.use` calls include JSON parsing, security response headers, static asset serving, and Vite middleware. No global authentication/authorization middleware was found in that list. This makes route-specific checks essential; the presence of CORS/security headers is not an authorization control.

## Production containment

- The old local JSON store is `.data/production-live-db.json`; seed data is loaded by the R7 server.
- The legacy local JSON ↔ Supabase sync endpoints are already disabled with HTTP 410.
- The automatic local JSON catalog-to-Supabase sync helper is already disabled.
- This audit adds an unconditional fail-closed Production startup guard for the R7 server, even when strong secrets are configured.
- AI Studio/local development remains available with `NODE_ENV` other than `production`.
- No Supabase schema/data, Auth, RLS/grants, Storage, Edge Function, payment, wallet, settlement or customer record was changed.

## Required remediation sequence

1. Keep the R7 server blocked from Production.
2. Build an explicit route registry: `PUBLIC_READ`, `PUBLIC_INTAKE`, `AUTHENTICATED_CUSTOMER`, `BUSINESS_OWNER`, `BRANCH_EMPLOYEE`, `PLATFORM_ADMIN`, `WEBHOOK_SIGNATURE`, or `DISABLED`.
3. Remove caller-selected identity/role from session issuance and all privileged writes.
4. Replace full-state JSON APIs and all local JSON persistence with the current Supabase tables, Edge Functions, RPCs, RLS and audited server-side contracts.
5. Add negative and positive tests per route: no token, invalid token, anonymous session, wrong tenant, wrong business, wrong branch, wrong role, owner allowed, platform admin allowed, replay/idempotency, and CSRF for cookie sessions.
6. Port MantiGo, orders, billing, wallets and finance only after their current Manty API/DB/Edge/RLS contracts are mapped and exact-head CI passes.

**No route is certified by this inventory alone. Source presence or a passing frontend build is not proof of API security or Production readiness.**


## Fresh route scan addendum — 2026-12-01 (current-main review)

A fresh static scan was run against the current `main` source at branch base `ee2e5af3be7e8099429f06e28fbdf0ffccdc5d2b`, after the Supabase boundary hardening and API inventory changes.

- The scan still finds 139 Express route declarations; 88 are mutating verbs. These are source-shape counts, not unique business operations or a vulnerability count.
- The central `legacyRouteLocks` list contained 59 explicit method/path locks at the initial review base; subsequent containment PRs added business-delete, booking-create, and eight MantyGo mutation locks. The list blocks sensitive legacy reads and writes, but does not make the remaining endpoints certified.
- Existing catalog create/update/delete and bulk routes call `authorizeCatalogMutation`; MantyGo bulk sync performs signed-session and platform-admin checks; backup create/restore perform signed-session and Super Admin checks. These helper-based checks need runtime positive/negative tests and must be reviewed against current Supabase membership/RLS contracts.
- Public contact and ad intake now validate and allowlist fields; the legacy booking write is disabled. MantyGo request creation has input validation but still requires runtime abuse-control tests. Do not infer safety merely because an endpoint is intended to be public.
- A remaining direct local-JSON delete handler, `DELETE /api/businesses/:id`, had no route-level authorization call and was not covered by the denylist. This branch adds an explicit central HTTP 410 lock `LEGACY_BUSINESS_DELETE_DISABLED` and a source-validator assertion. This is containment, not the final Supabase delete implementation.
- No attempt was made to blanket-disable catalog routes that already have route-level authorization, or to alter public intake behavior without a route contract decision.

**Current disposition:** R7 remains blocked from Production by the unconditional startup guard. The next safe implementation step is route-by-route mapping and tests for public intake plus Supabase-authoritative business/catalog reads; no production API write should be enabled based on this static scan alone.


## MantyGo mutation containment addendum — 2026-12-01

A follow-up route review found that MantyGo provider bidding, counter-offers, bid responses, bid acceptance, request messages, status transitions, reviews, and channel creation did not consistently require a verified Supabase-backed actor. Some handlers used optional session checks; others had no actor check. The current branch adds explicit central HTTP 410 locks and source assertions for these eight mutation routes.

Public request creation and sanitized public request viewing are deliberately not included in these locks. This is temporary containment, not the final feature implementation. Re-enable each mutation only after Supabase Auth identity, customer/request ownership or provider/business membership, permitted state transitions, and positive/negative runtime tests are implemented.


## Notification API containment addendum — 2026-12-01

The legacy `GET /api/notifications` returned the complete in-memory notification collection without a viewer scope, while `POST /api/notifications` accepted caller-supplied title, body, and target and broadcast by default. This branch adds explicit HTTP 410 locks for both methods until notification reads are audience-scoped and writes require a verified privileged actor. No notification delivery provider or production data is changed.
