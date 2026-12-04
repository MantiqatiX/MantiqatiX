# P0 continuation status — 2026-12-04 (post migration recovery)

## Current mainline

- Repository: `MantiqaTiX/mantiqatiX`
- Branch: `main`
- Main SHA at this checkpoint: `ea43dcfb304f94093bec2920ef72f6c58d383c45`
- PR #164 (session signing secret hardening), #217 (read-only Production audit), #220 (continuation evidence), #221 (consolidated source hardening), #222 (financial Edge Function CORS), #223 (status refresh), and #231 (Production migration source recovery) are merged.
- PR #231 merge commit: `ea43dcfb304f94093bec2920ef72f6c58d383c45`.

## Verified deployment

The mainline GitHub Pages deployment for `ea43dcfb304f94093bec2920ef72f6c58d383c45` succeeded:
- Workflow run: https://github.com/MantiqaTiX/mantiqatiX/actions/runs/47294320040
- Build, canonical Pages URL smoke test, deployed 404 fallback smoke test, and deployed JavaScript/CSS asset verification passed.
- Canonical URL: https://mantiqatix.github.io/mantiqatiX/

This is frontend deployment only. It does not mean Supabase Edge Functions or database proposals were deployed.

## Production migration source recovery — complete at file level

PR #231 restored all 328 applied Production migration sources from the live `supabase_migrations.schema_migrations` ledger.

- 328 unique 14-digit applied versions are now represented by 328 migration files.
- The manifest records each version/name, statement count, UTF-8 byte length, and SHA-256.
- The Source Verification run passed all 90 steps, including the exact-version checks and all 328 file hash checks.
- The old 8-digit legacy master schema snapshot was preserved byte-for-byte under `supabase/archive/legacy/`, outside the active migration directory.
- No Production SQL, migration history, schema, data, GRANT/RLS, Auth, or Edge Function changes were made.

**Boundary:** source coverage is 328/328; clean replay/runtime schema parity is still NOT VERIFIED. The complete chain must be replayed in a disposable Production-equivalent environment before future database changes are approved.

## Production security evidence and remaining blockers

### Finance RPC ACLs

Read-only Production inspection confirms:
- `public.post_financial_journal(jsonb,jsonb)` — SECURITY DEFINER, EXECUTE currently granted only to `postgres`.
- `public.post_financial_journal_backend(uuid,jsonb,jsonb)` — SECURITY DEFINER, EXECUTE currently granted only to `postgres`.
- `public.create_settlement_backend(...)` — SECURITY DEFINER, EXECUTE currently granted to `postgres` and `service_role`, not `authenticated`.

The merged financial Edge Function sources use caller-JWT context. Do not deploy `financial-journal` or `post-financial-journal` before the authenticated RPC ACL proposal is validated and applied through a reviewed migration. Do not deploy `settlement-create` until beneficiary-to-tenant ownership is proven for MERCHANT, PARTNER, and CAPTAIN; the live settlement table has no beneficiary foreign key.

Read-only inspection of deployed Edge Functions found an additional release mismatch: deployed `financial-journal` v4 and `post-financial-journal` v4 still use service-role RPC calls. Production confirms `service_role` lacks EXECUTE on both journal RPCs, so those deployed call paths cannot invoke their RPCs. Deployed `settlement-create` v6 uses service_role, which currently has EXECUTE on its RPC, but the RPC does not prove beneficiary-to-tenant ownership. These deployed versions are not the safer caller-JWT source now on main; do not redeploy any of them until their respective SQL authorization and tenant-scope gates are complete.

### Matrimony privacy — active high-priority review

Production inspection found:
- The current profile SELECT policy allows broad authenticated non-anonymous reads of the matrimony profile base table, including guardian/direct contact columns.
- The three tables also have restrictive legacy `ALL` policies whose missing-claim default is fail-open.
- Request UPDATE policy allows both parties, not only the recipient.
- The three matrimony tables currently contain zero rows.

PR #235 contains a corrected proposal: one fail-closed restrictive confirmed-user gate per table, explicit `is_anonymous=false` checks, owner/party-scoped reads, recipient-only request resolution, RPC-only request/unlock DML, and mutual-acceptance contact unlock.

The PR #235 record reports a transaction-scoped DEMO role matrix covering owner, sender, recipient, unrelated user, registry-backed platform root, anonymous/missing claims, DML revocation, contact unlock, and verification guard; it also reports explicit rollback/read-back with no persisted fixtures or new policies. Exact-head Source Verification and Pages build have since passed. PR #235 remains Draft pending independent disposable Production-equivalent role-matrix validation, call-site verification, and rollback rehearsal. No Production DDL was applied.

### Other P0 finance and payment candidates

- **PR #242 — financial journal tenant scope/idempotency:** current-mainline Edge Function source and review-only SQL proposals route both journal functions through caller JWT, keep the legacy RPC postgres-only, and add tenant/business/branch/organization validation, finance-role checks, balanced lines, stable IDs, and content-verified idempotency. Exact-head Source Verification and Pages build are pending after the final role-list correction. Keep Draft until a disposable Production-equivalent database verifies the role matrix, cross-tenant references, and idempotent retry behavior. No Production SQL or functions were changed.
- **PR #238 — commission preview scope:** adds a strict confirmed-user and exact tenant/business/branch guard for `preview_commission_backend`. Exact-head Source Verification and Pages build passed. Three other authenticated-callable commission RPCs remain separately under review; do not enable commission-rule management until all four paths are fixed and role-tested.
- **PR #243 — Paymob order binding:** requires the signed `order.id` to match the provider order ID persisted on the exact payment record, and cross-checks the unsigned merchant reference. It adds source candidates for ordinary, subscription, digital-page, and MantiGO payment flows plus a review-only SQL proposal. Exact-head CI is queued. Keep Draft until isolated database tests and Paymob sandbox callback tests cover tampered references, wrong/missing order IDs, replay, concurrency, amount, and currency. No Production SQL or functions were changed.
- **PR #233 — MantiGO confirmed-user guards** and **PR #234 — trusted SECURITY DEFINER search_path** both passed exact-head Source Verification and Pages build; both remain Draft pending isolated PostgreSQL role/ACL tests.
- **PR #228** merged the review-only public showcase base-table policy proposal; its SQL remains under `supabase/proposals/` and was not applied to Production.

### Production Edge Function source inventory

Production has 45 ACTIVE Edge Functions. Main currently has 22 active function source directories. PR #185 archives exact deployed snapshots for 42 functions/61 source and config files, while the remaining three are byte-for-byte tracked matches. That snapshot PR remains Draft and is a provenance archive, not a deployment candidate. Do not deploy archived snapshots directly; reconcile each active function's source, version, config, authorization, and database dependencies before promoting it.

### Settlement beneficiary authorization — explicit deployment block

Read-only Production inspection confirms:
- `create_settlement_backend(...)` is SECURITY DEFINER and its ACL grants EXECUTE to `postgres` and `service_role`, not `authenticated`.
- Its first authorization step calls `assert_financial_membership(p_tenant_id)`, which requires `auth.uid()` and an active finance-role membership.
- The deployed `settlement-create` v6 Edge Function uses a service-role client for the RPC call; that context does not carry the caller's user JWT required by `auth.uid()`. The source now on main uses caller-JWT context, but the live ACL does not grant `authenticated` execution. Neither path is currently safe to deploy as-is.
- The function does not verify that `beneficiary_id` exists in, or belongs to, the supplied tenant; it does not whitelist beneficiary types; and its idempotent return path does not compare beneficiary type, channel, or reference ID.
- `settlement_transactions` has no beneficiary foreign key. `payout_destinations` has no owner foreign key or owner-type check constraint. Production currently has zero settlement rows, zero payout destinations, and zero financial obligations.
- Historical atomic settlement migrations only defined PARTNER and MERCHANT paths; the legacy atomic RPC signature was later removed. The available source does not establish an authoritative CAPTAIN-to-tenant mapping.

Do not grant `authenticated` EXECUTE, deploy `settlement-create`, or create payout rows until the product's authoritative MERCHANT/PARTNER/CAPTAIN identity mapping and payout-destination verification rules are defined and tested. The current service-role ACL must not be treated as a substitute for caller identity or beneficiary ownership.

### Anonymous/public policy classification

The Supabase advisor reports 92 anonymous-access policy findings. This count is not equivalent to 92 anonymously readable tables.

Read-only inspection found eight public tables with an actual `anon` SELECT table grant:
- `digital_pages` — published pages only.
- `digital_page_sections` — active sections on published pages.
- `legal_documents` and `legal_document_versions` — published legal content.
- `marketing_provider_profiles`, `marketing_provider_services`, and `marketing_services` — active public directory content.
- `platform_geo_areas` — active Egyptian geography rows at country/governorate/center levels.

Several other tables have policies mentioning `anon` but no anon SELECT grant, including the businesses showcase policy. Do not bulk-revoke public policies; review each table's grant, policy mode, row predicate, and column sensitivity.

### Other live Production findings

The earlier read-only audit remains applicable:
- 45 active Edge Functions.
- 69 SECURITY DEFINER functions executable by authenticated.
- One anon-executable SECURITY DEFINER function, the public targeted-advertisement read path.
- 10 RLS-enabled tables without policies.
- Leaked-password protection disabled.
- Default-business-owner trigger remains enabled. Four active default-owner memberships span four businesses for one account not registered as Platform Admin. Verify rightful ownership before any membership repair.
- No Auth, GRANT/RLS, data, financial, or Edge Function production changes were made in this continuation.

## Release decision

- Frontend: deployed and smoke-tested.
- Migration source coverage: 328/328, merged and hash-verified.
- Clean migration replay/schema parity: not yet verified.
- Source hardening: merged and CI-validated.
- Matrimony privacy: corrected proposal in Draft; DEMO transaction test is recorded by PR #235, exact-head CI passed, Production untouched.
- Finance journal RPC ACL and tenant scope: deployment blocked pending PR #242 disposable database tests. Settlement beneficiary scope: deployment blocked. Commission rule authorization: deployment blocked. Paymob callback order binding: deployment blocked pending PR #243 database/sandbox tests.
- Production Supabase Edge Function deployment: not performed.
- Overall Production readiness: **not certified**.
