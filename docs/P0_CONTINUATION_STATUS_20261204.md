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

The corrected SQL passed a transaction-scoped DEMO role matrix covering owner, sender, recipient, unrelated user, registry-backed platform root, anonymous/missing claims, DML revocation, contact unlock, and verification guard. Explicit rollback/read-back confirmed no test fixtures or new policies persisted. PR #235 remains Draft pending exact-head CI and a disposable Production-equivalent role-matrix test. No Production DDL was applied.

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
- Matrimony privacy: corrected proposal in Draft; DEMO transaction test passed, Production untouched.
- Finance/settlement RPC ACL and beneficiary scope: deployment blocked.
- Production Supabase Edge Function deployment: not performed.
- Overall Production readiness: **not certified**.
