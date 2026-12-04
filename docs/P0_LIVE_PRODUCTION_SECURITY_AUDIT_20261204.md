# P0 live Production security audit — refreshed 2026-12-04

## Scope and evidence boundary

Read-only recheck of the canonical GitHub repository and connected Supabase Production project. This refresh includes current main, exact-head PR checks, Security Advisor findings, PostgreSQL policy definitions/ACLs, and row counts for the matrimony tables.

**No Production or DEMO writes were performed.** No SQL, migration, RLS policy, GRANT, Auth setting, Edge Function, secret, customer record, wallet, payment, or business record was changed by this audit.

## Canonical sources

- GitHub repository: MantiqaTiX/mantiqatiX.
- Default branch: main.
- Current main observed: 1a68465c7bfd2595f84fe2c02ea7967a452c248d (includes merged P0 continuation status documentation PR #241).
- Supabase Production: project moyhiluyhjsujhwlyeuu, ACTIVE_HEALTHY.
- DEMO remains a separate environment and is not a substitute for Production-equivalent staging.
- User-provided R7 archive is historical and is not a deployable replacement for current main; see docs/R7_ARCHIVE_RECONCILIATION_20261204.md.

## Verified Production inventory

| Area | Observed state |
|---|---:|
| Applied Production migration ledger | 328 |
| Migration SQL files tracked on main after PR #231 | 328 |
| Active Edge Functions | 45 (last verified inventory) |
| Isolated Supabase development branches | None |
| Security Advisor: anon-executable SECURITY DEFINER | 1 |
| Security Advisor: authenticated-executable SECURITY DEFINER | 69 |
| Security Advisor: anonymous-access policy findings | 92 |
| Security Advisor: leaked-password protection | Disabled |
| Security Advisor: RLS enabled with no policies | 10 |

Migration source coverage is now restored and merged: **328/328** applied Production migration files are tracked on main. An independent read-only comparison against Production matched all version/name pairs, statement counts, UTF-8 byte lengths, and SHA-256 hashes; missing and unexpected rows were both zero. PR #231 exact-head Source Verification and Pages build passed before merge. The merge did not apply SQL to Production. Full-chain replay in a disposable Production-equivalent PostgreSQL/Supabase environment remains outstanding; source recovery is not proof of clean-install schema parity.

## P0 findings: matrimony privacy and lifecycle

Read-only PostgreSQL inspection of public.matrimony_profiles, public.matrimony_requests, and public.matrimony_contact_unlocks returned:

| Table | RLS enabled | Permissive policies | Restrictive policies | Authenticated SELECT/INSERT/UPDATE/DELETE grants |
|---|---:|---:|---:|---:|
| matrimony_profiles | yes | 4 | 3 | 4 |
| matrimony_requests | yes | 3 | 3 | 4 |
| matrimony_contact_unlocks | yes | 2 | 3 | 4 |

Each table has three legacy restrictive FOR ALL policies:
- authenticated_sessions_only
- mnt_non_anonymous_boundary
- non_anonymous_authenticated_guard

All three treat a missing is_anonymous claim as non-anonymous/allowed. Live inspection confirms these are RESTRICTIVE policies, not permissive policies. They must be replaced with a strict explicit is_anonymous = false condition.

Other verified policy issues:
- matrimony_profiles_select is a permissive SELECT policy whose predicate allows any authenticated session unless is_anonymous=true; it does not restrict full profile/contact fields to the owner.
- Profile UPDATE/DELETE and request/unlock paths still include legacy is_platform_admin() branches in the live definitions.
- matrimony_requests_update allows either request party to update the request row, so the sender is not restricted from changing lifecycle state.
- Authenticated retains direct DML privileges on all three tables. The companion lifecycle proposal must revoke direct request/unlock DML and route state transitions through verified RPCs.
- Current row counts are zero in all three tables; the exposure is a policy defect, not evidence that rows were read or leaked during this audit.

### Candidate PR status

- **PR #235** (security/p0-matrimony-fail-closed-rls-20261204, head bf5fd4708a24629d990ff3e158e2d4a8d2506b75): exact-head Source Verification and Pages build passed. The PR description was corrected to distinguish the nine legacy restrictive policies from command-specific permissive policies. Still Draft; no Production/DEMO SQL applied. Requires disposable Production-equivalent PostgreSQL role-matrix tests, call-site verification, and rollback rehearsal.
- **PR #232** was closed as superseded by PR #235.
- **PR #235** now replaces the nine legacy restrictive policies with one strict restrictive confirmed-user policy per table, removes the profile/request/unlock privacy bypasses, revokes direct request/unlock DML, and adds recipient-only lifecycle RPCs. Latest exact-head Source Verification and Pages build passed (head `946fd3a319d2d1f835ea4a2bf8b5fe39c8303fe7`). The PR records a transaction-scoped DEMO role matrix and rollback/read-back; this audit has not independently repeated that test. It remains Draft until a disposable Production-equivalent role matrix, call-site verification, and rollback rehearsal pass.
- No matrimony SQL has been applied to Production or DEMO.

## SECURITY DEFINER surface

### Anonymous-executable function

The only anon-executable SECURITY DEFINER function reported is:

public.get_mnty_targeted_advertisements(...)

Live PostgreSQL definition/ACL read confirmed:
- SECURITY DEFINER, owner postgres, pinned empty search_path.
- Read-only SQL projection of active, approved ads with active geographic targeting.
- Applies start/end time filters and optional ad-space/country/region/center/location matching.
- Returns a bounded projection and clamps result count to a maximum of 50.
- ACL currently permits anon and authenticated.

This appears to be an intentional public advertisement-delivery path, not a reason for a blanket revoke. Keep it only as an explicit public contract and add regression coverage for approved/active filtering, expiry, targeting, projection fields, and maximum result count.

### Authenticated-executable functions

The 69 authenticated-executable SECURITY DEFINER findings remain a review queue, not a bulk-revoke list. Review each function's caller identity, tenant/business/branch binding, internal authorization, owner, ACL, search_path, and caller graph.

Current relevant candidate PRs:
- **PR #233** MantiGO confirmed-user guards: exact-head Source Verification and Pages build passed; Draft pending isolated PostgreSQL execution/read-back and confirmed/anonymous/missing-claim role tests.
- **PR #234** authenticated SECURITY DEFINER search_path hardening: exact-head Source Verification and Pages build passed; Draft pending isolated execution/read-back of all targeted function definitions and ACL-preservation checks.
- **PR #238** commission preview business-scope proposal: current-mainline draft adds explicit confirmed-user, registered platform-root, tenant/business/branch scope checks to `preview_commission_backend`; exact-head Source Verification and Pages build passed. Three other authenticated-callable commission RPCs remain separately exposed to tenant-wide cross-business access and legacy SUPER_ADMIN membership checks.
- **PR #228** merged the review-only proposal to remove the public showcase base-table policy. The SQL remains under `supabase/proposals/`; it has not been applied to Production.
- **PR #242** financial journal scope/idempotency candidate: the final role-list correction excludes non-finance `MANAGER`. Latest exact-head Source Verification and Pages build are queued/in progress; do not mark CI passed until the final head completes. Still Draft pending isolated PostgreSQL tenant/business/branch role matrix and journal idempotency tests.
- **PR #243** Paymob order binding candidate: first CI run exposed source-contract and TypeScript parsing errors; those were corrected and exact-head checks have been re-queued. Do not treat it as passed until the latest head completes. It remains Draft pending isolated DB and Paymob sandbox callback tests.
- Do not revoke all authenticated EXECUTE grants as a blanket fix; preserve valid product flows while correcting specific authorization defects.

## Migration recovery

- **PR #231** merged as `ea43dcfb304f94093bec2920ef72f6c58d383c45`. It reconstructs 328 applied Production migrations from the live ledger, with exact version/name pairs, statement counts, byte lengths, and SHA-256 hashes. SQL statements are preserved in order and verbatim.
- Its exact-head Source Verification and Pages build passed before merge. The source-sync test was corrected to load the exact applied registry migration version `20261203195838`; the historical comment in `20261203195847` remains preserved verbatim and is documented as stale comment text.
- The legacy 8-digit schema snapshot is preserved byte-for-byte under `supabase/archive/legacy/`, outside the active migration directory.
- The merge is source-only. No migration was applied to Production or DEMO. Full-chain replay and schema/function/policy/grant comparison remain mandatory before any future migration deployment.
- Required next gate: replay the complete 328-file chain in a disposable Production-equivalent PostgreSQL/Supabase environment, and compare schema/functions/policies/grants before promotion.
- Do not run supabase db push against Production.

## Production Edge Function source inventory

- Production has 45 ACTIVE Edge Functions.
- Main currently contains 22 active function source directories.
- PR #185 preserves exact deployed snapshots for 42 functions across 61 source/config files; the remaining three active functions were byte-for-byte matches to tracked source.
- PR #185 remains Draft as a provenance archive. The recovered snapshots are not deployable candidates by themselves; each function needs source/config/authorization/database reconciliation before promotion.
- Do not deploy archived snapshots directly or bulk-copy them into the active `supabase/functions/` tree.

## Other release controls

- Leaked-password protection is still disabled. Confirm current plan eligibility and obtain appropriate authorization before changing Auth settings.
- 92 anonymous-access advisor findings need per-table/per-operation classification; some public directory/catalog/ad delivery may be intentional. Do not add or remove policies merely to clear an advisor count.
- Ten RLS-enabled tables with no policies require intended-access review; deny-by-default may be correct for client roles.
- No isolated Supabase staging branch exists. Creating a Supabase development branch can incur cost; no branch was created in this work.

## Deployment state

- Main commit 9af7f24ddfe41a3161f6efcd7361988958653c8f (R7 archive reconciliation) passed Pages build and deploy, including canonical URL HTTP 200, 404 fallback, and deployed asset verification.
- Main `ea43dcfb304f94093bec2920ef72f6c58d383c45` (migration source recovery) passed Pages build and deploy (workflow #47294320040; dynamic Pages #47294320222), including canonical URL HTTP 200/404 and deployed asset verification.
- Current main `1a68465c7bfd2595f84fe2c02ea7967a452c248d` includes PR #241 documentation. Its push-triggered Pages build and deploy succeeded in run #47296589802, including canonical URL HTTP 200, 404 fallback, and deployed asset verification. Canonical site: `https://mantiqatix.github.io/mantiqatiX/`.
- A PR Pages build is not a Production Supabase deployment. No live Supabase schema, Auth, Edge Function, secret, or payment deployment was performed.

## Release decision

- P0_SOURCE_AUDIT=REFRESHED_READ_ONLY
- MATRIMONY_POLICY_RISK=CONFIRMED
- MIGRATION_SOURCE_RECOVERY=COMPLETE_328_OF_328
- MIGRATION_CHAIN_REPLAY=NOT_VERIFIED
- P0_RUNTIME_VERIFICATION=NOT_COMPLETE
- PRODUCTION_DATABASE_CHANGES=NONE
- PRODUCTION_RELEASE=BLOCKED

Do not certify the platform as fully secure or production-ready until the migration chain is reconciled, isolated role/tenant/branch tests pass, the remaining P0/P1 authorization defects are closed, and the deployment/runtime gates are evidenced.
