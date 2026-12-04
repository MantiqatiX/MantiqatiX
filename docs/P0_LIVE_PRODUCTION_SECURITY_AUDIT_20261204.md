# P0 live Production security audit — refreshed 2026-12-04

## Scope and evidence boundary

Read-only recheck of the canonical GitHub repository and connected Supabase Production project. This refresh includes current main, exact-head PR checks, Security Advisor findings, PostgreSQL policy definitions/ACLs, and row counts for the matrimony tables.

**No Production or DEMO writes were performed.** No SQL, migration, RLS policy, GRANT, Auth setting, Edge Function, secret, customer record, wallet, payment, or business record was changed by this audit.

## Canonical sources

- GitHub repository: MantiqaTiX/mantiqatiX.
- Default branch: main.
- Current main observed: 9af7f24ddfe41a3161f6efcd7361988958653c8f (documentation-only R7 archive reconciliation after the previous verified app deployment).
- Supabase Production: project moyhiluyhjsujhwlyeuu, ACTIVE_HEALTHY.
- DEMO remains a separate environment and is not a substitute for Production-equivalent staging.
- User-provided R7 archive is historical and is not a deployable replacement for current main; see docs/R7_ARCHIVE_RECONCILIATION_20261204.md.

## Verified Production inventory

| Area | Observed state |
|---|---:|
| Applied Production migration ledger | 328 |
| Migration SQL files currently tracked on main | 4 |
| Active Edge Functions | 45 (last verified inventory) |
| Isolated Supabase development branches | None |
| Security Advisor: anon-executable SECURITY DEFINER | 1 |
| Security Advisor: authenticated-executable SECURITY DEFINER | 69 |
| Security Advisor: anonymous-access policy findings | 92 |
| Security Advisor: leaked-password protection | Disabled |
| Security Advisor: RLS enabled with no policies | 10 |

The migration-source gap remains a release blocker. PR #231 is recovering all 328 ledger payloads and their SHA-256 manifest, but it is still Draft and not merged. The recovery is source reconstruction, not proof that a clean replay produces Production-equivalent schema.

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

All three treat a missing is_anonymous claim as non-anonymous/allowed. They must be replaced with a strict explicit is_anonymous = false condition.

Other verified policy issues:
- matrimony_profiles_select is a permissive SELECT policy whose predicate allows any authenticated session unless is_anonymous=true; it does not restrict full profile/contact fields to the owner.
- Profile UPDATE/DELETE and request/unlock paths still include legacy is_platform_admin() branches in the live definitions.
- matrimony_requests_update allows either request party to update the request row, so the sender is not restricted from changing lifecycle state.
- Authenticated retains direct DML privileges on all three tables. The companion lifecycle proposal must revoke direct request/unlock DML and route state transitions through verified RPCs.
- Current row counts are zero in all three tables; the exposure is a policy defect, not evidence that rows were read or leaked during this audit.

### Candidate PR status

- **PR #235** (security/p0-matrimony-fail-closed-rls-20261204, head bf5fd4708a24629d990ff3e158e2d4a8d2506b75): exact-head Source Verification and Pages build passed. The PR description was corrected to distinguish the nine legacy restrictive policies from command-specific permissive policies. Still Draft; no Production/DEMO SQL applied. Requires disposable Production-equivalent PostgreSQL role-matrix tests, call-site verification, and rollback rehearsal.
- **PR #232**: overlapping earlier strict anonymous-claim correction; exact-head CI passed, but it remains Draft and not mergeable at the last check. Compare/supersede deliberately; do not merge duplicate policy proposals.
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
- Do not revoke all authenticated EXECUTE grants as a blanket fix; preserve valid product flows while correcting specific authorization defects.

## Migration recovery

- **PR #231** reconstructs 328 applied Production migrations from the live ledger, with a manifest of exact version/name pairs, statement counts, byte lengths, and SHA-256 hashes. SQL statements are preserved in order and verbatim.
- Its first exact-head Source Verification failed because a source test referenced the wrong migration filename (20261203153000...) instead of the applied ledger version (20261203195838...). The test was corrected to load the exact recovered file and separately assert the obsolete identifiers are absent.
- Current PR head at this refresh: 219c9939ca4e06cd9c73b41db6499e80d6041ba5; Source Verification is running and Pages build passed. Do not treat the rerun as passed until it completes.
- PR remains Draft. No migration was applied to Production or DEMO.
- Required next gate: verify all 328 file hashes, replay the complete chain in a disposable Production-equivalent PostgreSQL/Supabase environment, and compare schema/functions/policies/grants before promotion.
- Do not run supabase db push against Production.

## Other release controls

- Leaked-password protection is still disabled. Confirm current plan eligibility and obtain appropriate authorization before changing Auth settings.
- 92 anonymous-access advisor findings need per-table/per-operation classification; some public directory/catalog/ad delivery may be intentional. Do not add or remove policies merely to clear an advisor count.
- Ten RLS-enabled tables with no policies require intended-access review; deny-by-default may be correct for client roles.
- No isolated Supabase staging branch exists. Creating a Supabase development branch can incur cost; no branch was created in this work.

## Deployment state

- The last verified app deployment was for main commit fe185d588ba9c74c86e195be0b663d94da2711e8; both Pages build and deploy workflows succeeded.
- Current main 9af7f24ddfe41a3161f6efcd7361988958653c8f adds only the R7 archive reconciliation document. Its Pages build/deploy workflows were queued at the latest check; verify completion before calling that commit deployed.
- A PR Pages build is not a Production Supabase deployment. No live Supabase schema, Auth, Edge Function, secret, or payment deployment was performed.

## Release decision

- P0_SOURCE_AUDIT=REFRESHED_READ_ONLY
- MATRIMONY_POLICY_RISK=CONFIRMED
- MIGRATION_SOURCE_RECOVERY=IN_PROGRESS
- P0_RUNTIME_VERIFICATION=NOT_COMPLETE
- PRODUCTION_DATABASE_CHANGES=NONE
- PRODUCTION_RELEASE=BLOCKED

Do not certify the platform as fully secure or production-ready until the migration chain is reconciled, isolated role/tenant/branch tests pass, the remaining P0/P1 authorization defects are closed, and the deployment/runtime gates are evidenced.
