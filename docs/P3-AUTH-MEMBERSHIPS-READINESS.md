# P3 — User Accounts, Authentication, Profiles & Memberships

**Status:** PARTIAL — existing P3 foundations are merged; production release gates remain open.  
**Baseline:** `main` at `af824bbb3b1bdfac924f6ccdcb3949fd58788eb0` (2026-12-04).  
**Working branch:** `fix/p3-activation-gate-reconciliation-20261204`.

## Scope

P3 comprises registration/sign-in, Supabase Auth, OTP, Google OAuth, user profile, memberships/workspace selection, business-owner access, and employee/staff access. This document records the current verified state and the remaining release gates. It does not claim full P3 completion.

## Verified implementation on main

- `src/components/auth/LoginModal.tsx`: existing Supabase sign-in entry point.
- `src/components/auth/SupabaseUserProfilePanel.tsx` and `src/lib/supabaseUserProfile.ts`: profile display metadata is read from Auth user metadata. The profile write revalidates the active identity via `auth.getUser()` and requires the same user ID before `auth.updateUser()`.
- The profile normalizer exposes display name and phone only. Auth `user_metadata` is user-editable and is never treated as a source for roles, tenant/business/branch scope, membership, or permissions.
- Account email remains read-only in this slice. The contact phone is explicitly unverified.
- `src/lib/supabaseMemberships.ts`: normalizes caller-scoped membership response rows and preserves tenant, organization, business and branch identifiers for workspace display/selection. Normalized client data is not itself authorization.
- Employee management candidate is already merged (PR #125) and calls the scoped employee RPC client; browser code does not perform direct CRUD on employee tables.
- Existing employee UI flag is fail-closed and explicitly disabled in the GitHub Pages build. Do not change it to true as part of this branch.

## Merged P3 changes already present

- PR #122 — Supabase-backed account profile, merged as `61d27a88834811f6fa078f0d1c740d927d64b30c`.
- PR #125 — scoped owner employee panel and RPC client, merged as `77737892235e2169dfcd98aaaae79d1fd4c9a36d`.
- PR #127 — authenticated Supabase identity can reach profile while application role remains guest, merged as `2a769cf5fb9ff3fdfc39386f8f705cf1fc06da5f`.

## Security and release boundaries

- Supabase Auth is the identity source; only server/database-validated membership and platform-admin registry checks can authorize protected operations.
- Never accept browser-provided role, tenant, business, branch, membership, actor, or permission claims as proof of authority.
- Do not enable employee controls until the full owner/employee browser E2E matrix and the migration-provenance gate are satisfied.
- No client-side direct writes to employee or membership tables.
- No Auth provider, Production/DEMO Auth user, schema, migration, RLS, GRANT, RPC, Edge Function, or tenant record changes are included in this documentation checkpoint.

## Open production gates

1. Verify the exact OTP/email confirmation and Google OAuth provider configuration in the intended Production and DEMO projects; confirm redirect allowlists and callback handling. Do not infer provider readiness from frontend code.
2. Complete positive/negative authentication and membership E2E with distinct customer, owner, manager, staff, employee, unassigned and registered platform-admin accounts.
3. Prove membership activation, branch/business scope, permission ceilings, suspension and revocation end-to-end.
4. Reconcile the original migration provenance for the live employee tables, triggers, RPCs, constraints, grants and dependencies. Current snapshot documentation is reference-only, not an executable migration.
5. Resolve the employee activation legal-gate defect tracked in PR #155: first ACTIVE membership INSERT is not covered by the currently inspected UPDATE-only trigger; the reactivation actor/subject contract is inconsistent; Production EMPLOYEE_AGREEMENT requirement is configured disabled. The SQL in that PR is proposal-only and must not be applied without isolated staging verification and review.
6. Add owner-approved phone verification and account email-change confirmation.
7. Decide whether a durable private application-profile table is needed only after reconciling existing profile/media/consent tables and production RLS.

## Verification evidence

- Profile and membership normalization test scripts are present in `package.json` and the source-verification workflow.
- PR #122 and #127 contain unit tests for safe profile normalization and navbar identity visibility.
- PR #125 records Source Verification and Pages CI success, read-only DEMO authorization tests, and rollback-only RPC tests; actual owner/employee browser acceptance remains outstanding.
- The current `main` check run for commit `af824bbb3b1bdfac924f6ccdcb3949fd58788eb0` was queued/in progress during this checkpoint. It must not be marked passed until a completed exact-head run is observed.

## Readiness

P3 implementation is partial. The profile and scoped employee panel code exists and is merged; production Auth provider configuration, full actor-isolation browser E2E, employee migration provenance, activation legal gate, email/phone verification and final operational acceptance are not fully verified. No 100% or production-ready claim is made.
