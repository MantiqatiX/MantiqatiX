# MANTIQATIX Release Recheck — 2026-12-04

## Decision

**Public Pages release: DEPLOYED AND VERIFIED. Full transactional SaaS production release: BLOCKED.**

This checkpoint separates the verified public static site from authenticated transactional runtime readiness. A successful Pages deployment does not prove Supabase schema, RLS, Edge Functions, payments, employee activation, or recovery readiness.

## Source and deployment evidence

- Repository: `MantiqatiX/mantiqatiX`
- Main commit checked: `6cfa0721e07b8dd837ad003cafeb152d4c08a558`
- Main workflow: `Deploy MantiqatiX to GitHub Pages`, run `47280050382`, completed successfully.
- Pages build/deployment workflow: run `47280049298`, completed successfully on the same SHA.
- Build checks passed: dependency installation, public-directory privacy filters, source safety, membership/profile/employee normalization tests, AI Studio workspace boundaries, case redirect tests, owner portal deferred loading/session retention, public-directory live-data gate, TypeScript validation, static build, demo-fixture exclusion, SEO/Open Graph metadata, and artifact upload.
- Deploy checks passed: Pages deployment, canonical URL and 404 fallback smoke test, and deployed JavaScript/CSS asset verification.
- Canonical URL: https://mantiqatix.github.io/mantiqatiX/
- Deployed assets verified by the workflow: `/mantiqatiX/assets/index-BQn8rlhP.js` and `/mantiqatiX/assets/index-ACKE3-r6.css`.

This verifies the public Pages artifact only.

## Review findings on open candidates

### PR #211 — Matrimony privacy and request lifecycle

- Current head inspected: `5bbd181f4dd45b4bc6bf1f43b1a62266b3d75ccc`.
- Found a reversed anonymous-user predicate in multiple proposed lifecycle RPCs: the current condition rejects confirmed users and can allow anonymous users past that check.
- Review comment added requesting an explicit `is_anonymous = false` predicate and executable confirmed/anonymous/missing-claim tests.
- SQL remains proposal-only. Keep Draft and do not apply to DEMO or Production until corrected PostgreSQL role-matrix and product-flow tests pass.

### PR #210 — Provider profile direct-read restrictions

- Current head inspected: `0da903e66f5503b03d1f0ff18393ef106349286a`.
- Source verification and Pages build were reported successful for that head.
- SQL is proposal-only; static source assertions do not prove RLS behavior under anon/authenticated roles.
- Review comment added requesting isolated role-matrix tests for owner, unrelated user, tenant/business CRM manager, branch-scoped manager, platform root, and sanitized public discovery.
- Keep Draft; no Production SQL or Edge Function deployment.

### PR #207 — API cash payment intent idempotency

- Current head inspected: `095999172d93accf99e412caaafde9e0187b34e3`.
- The change depends on PR #193 for database-side branch scope and payment-method/idempotency guarantees.
- The PR description's CI evidence references a different head SHA than the currently inspected head.
- Review comment added requiring exact-head CI, executable RPC idempotency/conflict tests, and coordinated review with #193.
- Keep Draft; no SQL or Edge Function deployment.

### PR #206 — Business deactivation authorization

- Current head inspected: `6ad05ce0c7769603c1dc938c0d47115fe49a212d`.
- The Edge Function forwards the caller JWT, but its matching authenticated-only RPC authorization/grant remains in a proposal file.
- Deploying the Edge Function before the database contract is applied would leave the route incompatible with the currently observed Production ACL.
- Review comment added requiring isolated role-matrix tests and a coordinated SQL/Edge Function release and rollback plan.
- Keep Draft; no Production mutation.

### PR #188 — MantiGO confirmed-user RPC hardening

- Current head inspected: `6c2090c4c190b6cd90f63ccc597085a4e6321315`.
- The proposal dynamically rewrites 15 SECURITY DEFINER functions.
- Review identified a likely escaping defect in the regexp replacement string: it appears to emit a literal backslash-plus-1 instead of the captured indentation, potentially producing invalid PL/pgSQL.
- Review comment added requesting correction and an actual PostgreSQL transactional execution/read-back test of all 15 rewritten definitions.
- Keep Draft; no Production or DEMO SQL applied.

### PR #205 — SMM first-admin bootstrap latch

- Current head inspected: `d36c22bbac0a825f986740db5ac3c9783bf3fbe7`.
- Proposal is rollback-only and initializes the latch as consumed, failing closed for the currently audited Production state.
- Static assertions do not replace disposable-database tests for last-admin deletion, subsequent signup denial, and concurrent Auth inserts.
- Keep Draft pending recovery of original migration provenance and isolated PostgreSQL lifecycle tests.

### PR #203 — Commission preview business scope

- Current head inspected: `e4adef854b97275ed4765ec711d1a0faeded1333`.
- Proposal covers only `preview_commission_backend`; its own documentation identifies other authenticated commission SECURITY DEFINER RPCs with unresolved tenant/business/platform-root authorization.
- Keep Draft; do not treat this partial proposal as complete commission authorization hardening.

### PR #201 — Public showcase business policy

- Current head inspected: `05b910bedf67456492fb1ca585e7d8161fdd2e0b`.
- Proposal removes one broad public base-table policy while retaining the member policy and sanitized directory Edge Function.
- It is a small SQL proposal with source assertions only; verify anonymous/authenticated REST behavior and directory regression in isolated staging before promotion.
- Keep Draft.

## Production boundaries that remain closed

- No Production or DEMO SQL, migrations, RLS policies, grants, triggers, Auth settings, secrets, payments, orders, wallets, or customer/business data were changed during this recheck.
- No Supabase Edge Function was deployed during this recheck.
- Proposal SQL under `supabase/proposals/` is not a migration and is not evidence of a live database change.
- Employee management remains fail-closed; `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false` remains the release gate until legal agreement publication, activation semantics, and cross-actor E2E are proven.
- The Production migration ledger reconciliation remains mandatory before any schema promotion.
- The public Pages deployment must not be described as a complete commercial SaaS release.

## Next release sequence

1. Correct and transactionally test #211 and #188 in an isolated PostgreSQL environment.
2. Complete role-matrix and sanitized-directory tests for #210 and #201.
3. Reconcile #207 with #193 and #206 with its exact SQL/RPC contract; test before deployment.
4. Finish the remaining commission RPC authorization audit before treating #203 as a complete P0 fix.
5. Recover the missing Production migration provenance and reconcile the full migration ledger.
6. Establish an isolated staging branch/database and rehearse forward migration and rollback paths.
7. Re-run exact-head Source Verification and Pages checks after each candidate is updated to current `main`.
8. Deploy Edge Functions and apply database changes only as coordinated, approved releases with read-back verification.

## Merge and deployment result for this checkpoint

- No additional PR was merged in this recheck because the reviewed candidates are Draft, stale against current `main`, dependent on unapplied SQL proposals, or missing required executable authorization tests.
- The latest verified public Pages deployment remains live at the canonical URL above.
- This is an intentional release hold, not a claim that the remaining work is complete.
