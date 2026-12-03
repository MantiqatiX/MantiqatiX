# MantiqatiX — Production Readiness Register

**Review date:** 2026-12-03  
**Primary repository:** `MantiqatiX/mantiqatiX`  
**Production frontend:** GitHub Pages  
**Official Supabase project:** `moyhiluyhjsujhwlyeuu` (`MANTIQATIX FINAL`)  
**Current integration branch:** `integration/demo-supabase-reconciled-20261203`  
**Current integration PR:** [#45](https://github.com/MantiqatiX/mantiqatiX/pull/45)  
**Reviewed integration commit:** `503109fab89bb417df534979ad017574c13bc479`

This register adapts the reusable production controls in `MantiqatiX/New-production-code` to the actual MantiqatiX application. It records evidence and blockers; it is not a production certification.

## Verified evidence

| Area | Status | Evidence / remaining work |
|---|---|---|
| React/Vite build | **PASS — integration branch** | GitHub Pages build passed at commit `285cdf2`: TypeScript validation, static build, and public bundle privacy check all passed. |
| Source safety | **PASS — integration branch** | Source-verification passed at commit `285cdf2`, including auth, public directory, contact consent, owner portal, wallet/admin mutation guards, and Edge Function contracts. |
| Supabase Edge Function type checks | **PASS — integration branch** | Deno checks passed for `public-catalog-directory`, `catalog-admin`, `catalog-platform-admin`, `order-create`, `order-status-update`, `payment-intent`, and the isolated DEMO functions. |
| Production frontend | **NOT DEPLOYED FROM THIS PR** | PR runs build and validate an artifact; the production deployment job is skipped for pull-request events. `main` and the current GitHub Pages site have not been updated by PR #45. |
| Supabase project health | **OBSERVED HEALTHY** | Project `MANTIQATIX FINAL`, ref `moyhiluyhjsujhwlyeuu`, reported `ACTIVE_HEALTHY` during the 2026-12-03 inspection. |
| Live public directory | **LIVE SMOKE TEST PASS** | Canonical Pages `OPTIONS=200` and `GET=200`; response contained 10 published businesses, 47 public items, 12 explicitly public prices, and 0 profiles with complete public contact consent. |
| Customer email authentication | **IMPLEMENTED / STAGING VERIFICATION REQUIRED** | Email/password uses Supabase Auth. Session bootstrap starts as guest and grants customer status only after an exact active CUSTOMER membership is read. |
| Google OAuth | **CODE IMPLEMENTED / PROVIDER NOT VERIFIED** | The frontend uses Supabase Google OAuth. Provider enablement, credentials, and redirect allow-list still need verification in Supabase Auth settings. |
| New-account membership | **SERVER-SIDE TRIGGER OBSERVED** | The production Auth user-insert trigger creates a low-privilege CUSTOMER membership for tenant `MNTY-PLATFORM`; it does not grant owner or platform-admin roles. |
| Password recovery | **IMPLEMENTED / EMAIL DELIVERY NOT VERIFIED** | Supabase reset and update flows preserve the GitHub Pages repository path. Verify actual email delivery, recovery expiry, and session revocation. |
| Owner catalog portal | **INTEGRATED / END-TO-END ROLE TEST PENDING** | The main app mounts `PublicOwnerPortal`. It uses existing-account OTP (`shouldCreateUser: false`), RLS-visible memberships, server-rechecked `catalog-admin` operations, and the scoped order inbox described below. Test with genuine owner, branch-scoped, read-only, customer, and unrelated accounts. |
| Platform-admin Edge Function | **LIVE v25 / LEGACY ADMIN UI BLOCKED** | `catalog-platform-admin` is ACTIVE with `verify_jwt=true`; canonical origin is `https://mantiqatix.github.io`. It verifies the bearer user and requires `SUPER_ADMIN`, no business/branch scope, and `permissions.scope=PLATFORM` plus `full_control=true`. The legacy client-side admin UI remains fail-closed and is not certified for use. |
| Public catalog isolation | **IMPLEMENTED / SOURCE TESTED** | Production and isolated DEMO read from their configured Supabase public-directory projection. Local seed fixtures are not mixed into a configured Supabase directory. Public projections remain read-only. |
| Owner order inbox Edge Function | **LIVE v1 / SOURCE TYPECHECKED** | `owner-orders` is ACTIVE with `verify_jwt=true`; it verifies the user, checks exact active membership/business/branch scope, allows only authorized tenant-wide OWNER or registered platform-admin access beyond direct business memberships, sanitizes `items_json`, and queries orders using tenant, business, and branch filters. Owner portal displays the latest 50 orders and status transitions; live role E2E testing is pending. |
| Production order-create Edge Function | **LIVE v10 / NOT WIRED TO CUSTOMER UI** | CORS now accepts the canonical Pages origin; `verify_jwt=true`. The function verifies the user, checks membership/business/catalog scope, calculates prices server-side, and uses an idempotency key. Its final RPC now runs with the verified user JWT so PostgreSQL `auth.uid()` matches the customer. The checkout UI still uses a manual WhatsApp handoff for public listings; no stored Production order is claimed. |
| Production order-status Edge Function | **LIVE v6 / OWNER PORTAL WIRED** | CORS now accepts the canonical Pages origin; `verify_jwt=true`. The status RPC runs with the verified actor JWT. The owner portal exposes permitted status transitions; PostgreSQL enforces business, branch, role, payment, and explicit membership permission checks. Full role-based end-to-end validation is still pending. |
| Order RPC database grants | **APPLIED / VERIFIED** | Migrations `grant_authenticated_order_backend_rpcs`, `enforce_branch_scope_on_order_status_updates`, and `honor_order_update_membership_permissions` were applied to Production. `authenticated` may execute the two self-authorizing order RPCs; `PUBLIC` and `anon` are revoked; the existing `service_role` grants remain. Status updates require exact business/branch scope and honor explicit order-write restrictions. |
| Public Production checkout | **MANUAL WHATSAPP HANDOFF ONLY** | Requires explicit public-contact consent and an approved WhatsApp number; labels the total as an estimate and does not create an order, invoice, inventory reservation, or payment. The latest live directory smoke test found 0 fully consented contact profiles, so no contact number is exposed until owners complete consent. |
| Paymob payment intent | **LIVE v10 / PAYMENT NOT CERTIFIED** | CORS now accepts the canonical Pages origin; `verify_jwt=true`. The backend validates the order/pricing snapshot and uses server-side Paymob configuration. Actual secret availability, Paymob sandbox transaction, signed webhook delivery, reconciliation, refunds, and settlement remain unverified; payment controls must remain disabled until these tests pass. |
| Paymob webhook | **ACTIVE v11 / END-TO-END NOT VERIFIED** | A webhook function exists, but no verified full payment-intent → callback signature → ledger reconciliation test has been completed. |
| Wallet / financial ledger | **BLOCKED IN LEGACY UI** | Local-only balance mutations are disabled. Do not reactivate deposits, withdrawals, commissions, ad debits, or grants until server-authoritative journal operations, idempotency, audit evidence, and permission tests are complete. |
| Advertising spend / wallet deduction | **BLOCKED IN LEGACY UI** | Client-only cover-ad activation and wallet deduction are disabled. Campaign creation and debit must be one authorized server transaction before this UI is re-enabled. |
| Legacy admin profile/owner/commission writes | **BLOCKED** | Old local-only mutation handlers now fail closed and do not display success. Re-enable only through protected server contracts. |
| Media uploads | **NOT VERIFIED** | Legacy local upload paths are not a verified production storage service. Use scoped Supabase Storage authorization, content validation, size limits, and ownership checks before re-enabling. |
| Realtime operations | **NOT VERIFIED** | Legacy SSE endpoints are not a verified GitHub Pages service. Implement and test authenticated Supabase Realtime subscriptions before showing a live-connected status. |
| Backup and restore | **BLOCKED / NO RESTORE DRILL** | No successful application-level backup/restore drill was verified. A local JSON export is not proof of a Supabase production backup. |
| Monitoring and alerting | **PARTIAL / NOT CERTIFIED** | GitHub Actions provide build/source evidence. Production alerting, actionable logs, incident ownership, and recovery procedures still need evidence. |
| Privacy and legal review | **NOT ASSESSED** | Review retention, deletion, contact consent, privacy notice, accessibility, and applicable consumer/sector obligations before launch. |

## Authentication and authorization rules

1. Supabase Auth establishes identity; it does not, by itself, grant business or platform privileges.
2. A newly registered user receives only the low-privilege CUSTOMER membership created by the server-side Auth trigger.
3. The browser must never create or modify rows in `user_memberships`, set an administrative role in local storage, or trust user metadata as authority.
4. Owner portal workspaces must be derived from the authenticated user's memberships and rechecked by `catalog-admin` for every private catalog read or mutation.
5. Platform-admin operations must be rechecked by the protected `catalog-platform-admin` Edge Function using the independent platform permission contract.
6. A user without an eligible membership remains a guest or sees the no-workspace state. Never fall back to the first business in local state.
7. The public catalog is read-only. Public projections cannot be used as a source for private owner writes.
8. The order RPCs are executable by authenticated users only after the migration and still validate `auth.uid()`, membership, tenant/business scope, and state transitions inside PostgreSQL.
9. Public WhatsApp handoff is not a platform order. It must not be presented as an invoice, stock reservation, payment, or confirmed order.

## Production Edge Function versions verified on 2026-12-03

| Function | Version | JWT verification | Verified change |
|---|---:|---|---|
| `catalog-platform-admin` | 25 | ON | Canonical Pages origin; existing full platform-admin check retained; UUID branch validation repaired. |
| `order-create` | 10 | ON | Canonical origin; final order RPC receives verified user JWT context. |
| `order-status-update` | 6 | ON | Canonical origin; status RPC receives verified actor JWT context. |
| `payment-intent` | 10 | ON | Canonical Pages origin; pricing and Paymob server-side contract retained. |

The CORS updates did not change JWT verification settings. The platform-admin function retains its server-side `SUPER_ADMIN` / `PLATFORM` / `full_control` requirements.

## Reuse from New-production-code

The following controls are adopted as project rules:

- Keep Production, staging, and DEMO Supabase projects isolated. A DEMO configuration must fail closed rather than fall back to a Production URL or key.
- Keep privileged credentials server-side. Browser code may use only the public/publishable key and user-scoped access tokens.
- Review migrations, RLS, object/tenant/branch boundaries, and denied cases before enabling a mutation.
- Require reproducible checks before merging and preserve a rollback path.
- Record backup/restore, observability, and incident-response evidence instead of treating the existence of a config file as proof.

The generic templates and workflows are references, not replacements for MantiqatiX-specific checks.

## Remaining release gates

Do not merge PR #45 or mark the application production-ready until:

- Google provider settings and redirect allow-list are verified in Supabase Auth.
- Owner portal is tested with genuine owners, branch-scoped users, read-only members, customers, and unrelated accounts.
- Customer order placement is wired to the server order endpoint; the owner portal order inbox and status workflow are exercised with real Production owner/branch/customer accounts and an actual order.
- Paymob sandbox payment and signed webhook reconciliation pass end-to-end before any payment UI is enabled.
- Wallet/financial journal operations, ad spend, media uploads, backup/restore, realtime, monitoring, and incident response have verified server-side contracts and operational tests.
- Privacy, public contact consent, data retention/deletion, and applicable legal requirements are reviewed.
- The release commit is merged to `main`, then the actual GitHub Pages deployment is verified against that exact commit.

**Current decision: NOT CERTIFIED FOR FULL PRODUCTION.** The auth and public catalog boundary have improved; platform, order-create, order-status, payment-intent, and owner-orders functions have been repaired and deployed. The owner order inbox is integrated but has not yet been exercised against a real Production order. The remaining release gates above are real blockers, not optional documentation items.
