# P0 live Production security audit — 2026-12-04

## Scope and evidence boundary

This is a read-only checkpoint against the canonical GitHub repository and the connected Supabase Production project. The audit queried repository metadata, current `main`, open PR metadata, exact-head Actions runs, Supabase migration history, table/RLS metadata, Edge Function inventory, Security Advisor findings, and PostgreSQL function definitions/ACLs.

**No Production or DEMO writes were performed.** No SQL, migration, RLS policy, GRANT, Auth setting, Edge Function, secret, customer record, wallet, payment, or business record was changed. No merge or Production deployment was performed by this audit.

## Canonical sources

- GitHub repository: `MantiqaTiX/mantiqatiX`.
- Default branch: `main`.
- Main head observed after the P0 session-secret merge: `9615ef0d474f37a451fc57ac01de44ae726aa2b6`.
- Connected Supabase Production project: `MANTIQATIX FINAL`, status `ACTIVE_HEALTHY`.
- Connected DEMO project is separate: `MantiqatiX-DEMO`; it is not a substitute for Production-equivalent validation.
- User-uploaded AI Studio ZIP is dated 2026-11-11 and contains no Git commit identity. Treat it as a historical reference snapshot, not as a current source of truth or a deployable replacement for `main`.

## Verified Production inventory

| Area | Observed state |
|---|---:|
| Supabase migration ledger | 328 applied migrations |
| Migration SQL files tracked on current `main` | 4 |
| Active Edge Functions | 45 |
| Public tables inspected | RLS enabled on the listed tables |
| Supabase development branches | Only `main`; no isolated staging branch |
| Security Advisor: anon-executable SECURITY DEFINER | 1 finding |
| Security Advisor: authenticated-executable SECURITY DEFINER | 69 findings |
| Security Advisor: anonymous-access policy findings | 92 findings |
| Security Advisor: leaked-password protection | Disabled |
| Security Advisor: RLS enabled with no policies | 10 findings |

The mismatch between 328 Production migration records and four tracked migration files is a **release blocker**. Do not replay historical migrations or synthesize a baseline from incomplete source. Recover exact migration names/content and reconcile checksums/versions first.

## P0 security findings and interpretation

### 1. SECURITY DEFINER execution surface

The Production database currently reports:
- One SECURITY DEFINER function executable by `anon`: `public.get_mnty_targeted_advertisements(...)`.
- Sixty-nine SECURITY DEFINER functions executable by `authenticated`.

The anon-executable advertisement function was read from PostgreSQL. Its body is a read-only SQL query over active, approved advertisements and active geographic targeting rows, with bounded result count. This appears to be an intentional public advertising read path, not evidence by itself of private-data disclosure. Keep it only if public access is a documented product requirement; add explicit contract tests for approved/active filtering, expiry, targeting, and maximum result count.

The 69 authenticated-executable SECURITY DEFINER findings are a review queue, not a safe bulk-revoke list. Each function must be classified by:
- Whether it is a helper or a client-callable RPC.
- Whether identity is derived from `auth.uid()` or trusted server context.
- Whether caller-supplied user, tenant, business, and branch IDs are cross-checked.
- Whether authorization is checked inside the function.
- Whether the function is invoked by Edge Functions with service-role context.
- Whether its EXECUTE ACL is intentionally authenticated-only or must be service-role-only.
- Whether `search_path` is pinned safely and every referenced object is schema-qualified.

Do not revoke all authenticated EXECUTE grants as a blanket fix; this can break valid product flows while leaving caller-identity flaws unresolved.

### 2. Platform-root authority

The live definition of `public.mnty_is_registered_platform_admin()` checks:
- A non-null `auth.uid()`.
- The JWT is not anonymous.
- The user exists in `private.platform_admins`.

The live `public.mnty_can_platform_admin()` delegates to that registry-backed helper. This is the correct authority source to preserve; role labels or client-supplied flags must not independently grant platform-root privileges.

### 3. RLS and anonymous policies

Security Advisor reports 92 anonymous-access policy findings. These must be classified by table and operation. Public directory/catalog/advertisement reads may be intentional; personal, employee, CRM, financial, legal, membership, and operational records must not inherit public access.

Ten tables have RLS enabled but no policies. This is generally deny-by-default for API roles, but each table must be checked against intended service-role/backend access and product requirements. Do not add broad policies simply to clear an advisor warning.

### 4. Supabase Auth

Leaked-password protection is disabled. The connected organization is on a plan where this control was previously identified as plan-gated. Recheck current plan eligibility and supported Auth configuration before proposing a change. Do not claim the control is enabled.

## Open P0 work — merge gate

The following PRs were inspected. Exact-head CI is not equivalent to database runtime verification or Production approval.

| PR | Scope | Current blocker |
|---|---|---|
| #164 | Require explicit high-entropy session signing secrets | **Merged** into `main` as `9615ef0d474f37a451fc57ac01de44ae726aa2b6` at 2026-12-04 06:08:14 UTC. Exact-head source verification and build passed; no review submission was recorded. This does not verify Production environment-secret configuration or complete a Production deployment. |
| #169 | Catalogue RPC platform-root authorization | Merge conflict/dirty state; no review; SQL proposal requires isolated runtime tests. |
| #176 | Business/branch RLS and provider activation | Draft and dirty; no review; proposal SQL and route wiring need staging verification. |
| #188 | Require confirmed users for MantiGO RPCs | Draft; no review; SQL proposal requires positive/negative role tests. |
| #205 | One-time SMM first-admin bootstrap latch | Draft; no review; proposal needs lifecycle and rollback validation. |
| #212 | Disable legacy session minting and whole-state APIs | Draft and dirty; exact-head source verification and Pages build passed, but branch must be reconciled with current `main` and reviewed. |
| #215 | Consolidate Production source recovery | Draft; exact-head source verification and Pages build passed; documentation/source inventory does not resolve the remote migration-history gap. |

PR #164 has since been merged by repository activity after exact-head CI passed. The audit did not perform that merge. No other inspected P0 PR is currently cleared for merge: remaining candidates are drafts, conflict/dirty, lack review, or still require database runtime evidence.

## Deployment state

The latest observed `main` head is `9615ef0d474f37a451fc57ac01de44ae726aa2b6`. Its Pages build and deployment workflows were `queued` at the latest check. A PR Pages build is not a Production deployment. Do not report the latest main deployment as complete until its run concludes successfully and the published URL is verified.

## Required next execution sequence

1. Recover the exact 328-row Production migration history and reconcile the four tracked SQL files; do not replay unknown history.
2. Create an isolated, Production-equivalent database test target only after its cost and setup are approved. The current Supabase project has no development branch.
3. For each SECURITY DEFINER function, map callers and verify identity/scope enforcement, ACL, owner, and `search_path`; prioritize financial, platform-admin, tenant-wide, employee, and customer-private operations.
4. Complete P0 positive/negative tests for anon, unconfirmed user, confirmed customer, tenant owner/admin, business-scoped member, branch-scoped member, and registry-backed platform admin.
5. Rebase/resolve stale P0 PRs individually, rerun CI on exact heads, obtain qualified security review, and merge only after required runtime evidence.
6. Recheck leaked-password protection eligibility and record whether the control can be enabled on the current plan.
7. Keep Production SQL/RLS/GRANT/Auth changes and Edge Function replacements behind explicit approval, tested rollback, and verified source parity.

## Release decision

- `P0_SOURCE_AUDIT=COMPLETED_READ_ONLY`
- `P0_PRODUCTION_SECURITY=NOT_VERIFIED`
- `P0_MERGE_READY=NO`
- `P0_PRODUCTION_DEPLOYMENT=BLOCKED`

This checkpoint records observed facts and release gates; it does not certify the platform as secure or production-ready.
