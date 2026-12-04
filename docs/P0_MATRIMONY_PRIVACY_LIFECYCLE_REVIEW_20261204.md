# Matrimony Production privacy and lifecycle review — 2026-12-04

## Verified Production findings

Read-only inspection of Production confirms:

- `matrimony_profiles_select` currently allows every authenticated session whose JWT is not explicitly anonymous to read profile rows. The base table includes guardian and direct contact fields.
- Each of the three tables has three legacy **restrictive** `ALL` policies named `authenticated_sessions_only`, `non_anonymous_authenticated_guard`, and `mnt_non_anonymous_boundary`. Read-only `pg_policies` inspection confirmed `permissive = RESTRICTIVE`. Their predicates default a missing `is_anonymous` claim to non-anonymous, so they fail open for missing claims. Restrictive policies are ANDed with permissive access; they must be replaced by a strict restrictive gate, not simply removed.
- Authenticated has direct SELECT, INSERT, UPDATE and DELETE table privileges on `matrimony_profiles`, `matrimony_requests`, and `matrimony_contact_unlocks`; RLS is the effective row boundary.
- `matrimony_requests_update` allows either party to update request rows, rather than reserving acceptance/rejection for the recipient.
- Production currently has zero rows in all three matrimony tables. This is a pre-user privacy and integrity exposure, not evidence of a past row disclosure.
- Production does not contain the proposed RC447/RC448 lifecycle RPC set.

## Corrected proposal

The privacy proposal now:

1. Replaces all nine legacy restrictive `ALL` policies with one explicit fail-closed restrictive confirmed-user gate per table. PostgreSQL ANDs restrictive policies with permissive access, so the gate remains in force for every operation.
2. Restricts profile base-table reads to the owner or registry-backed platform root.
3. Restricts request and unlock reads to request parties or registry-backed platform root.
4. Removes legacy tenant-role-based `is_platform_admin()` bypasses from the replaced policies.
5. Requires the JWT claim `is_anonymous` to be explicitly the text value `false`. Missing, true, or malformed claim values fail closed.

The lifecycle proposal now requires that same explicit confirmed-user claim in each of its five SECURITY DEFINER RPCs. Its request state machine permits only the target profile owner to accept/reject; direct request/unlock DML is revoked; contact retrieval requires mutual acceptance and a persisted unlock. The discovery RPC returns a sanitized projection without direct or guardian contact fields.

## DEMO notes

The earlier DEMO experiment was rolled back and read back. The corrected proposal was then compiled on DEMO inside one outer transaction with an explicit ROLLBACK. A DO-block verified three RESTRICTIVE confirmed-user gates, removal of all nine legacy restrictive guards, the RPC grants, revocation of direct request/unlock DML, the verification trigger, and both unique indexes. A separate JWT-claim transaction verified that only an explicit is_anonymous=false claim passes; true and a missing claim fail closed. Post-ROLLBACK read-back confirmed the new gate policies and helper functions were absent and the original policies remained. DEMO's current RC447/RC448 functions are not an exact Production-equivalent test target: they are service_role-only and use a weaker missing-claim default. This is syntax/contract evidence only, not the required full role-matrix test. Do not deploy this proposal to DEMO or Production without a disposable clone and role-matrix tests.

## Required validation before deployment

- Run the SQL against a disposable Production-equivalent PostgreSQL/Supabase environment.
- Exercise JWT contexts for confirmed user (`is_anonymous=false`), anonymous user (`true`), missing claim, and invalid claim.
- Verify owner, unrelated user, registered platform root, request sender, recipient, and unrelated user access.
- Prove each table has exactly one strict restrictive confirmed-user gate and none of the three legacy fail-open restrictive guards remain.
- Prove the sender cannot accept their own request; only the recipient can accept/reject.
- Prove direct request/unlock DML is denied and RPC transitions are idempotent.
- Prove discovery excludes contact fields and contact retrieval requires mutual acceptance plus a persisted unlock.
- Map all frontend/backend call sites before revoking direct DML; the current repository search did not identify direct matrimony table calls in tracked source.
- Reconcile migrations and obtain explicit approval before any Production DDL.

## Safety boundary

This PR is proposal and test source only. No Production/DEMO SQL, grants, RLS policies, data, Auth settings, or Edge Functions are changed.
