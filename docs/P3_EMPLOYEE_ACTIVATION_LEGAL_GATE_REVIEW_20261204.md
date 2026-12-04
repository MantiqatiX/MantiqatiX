# P3 Employee Activation Legal Gate — Review Record (2026-12-04)

## Scope

This is a source-level proposal to repair the employee activation consent trigger. It is not a database migration and has not been applied to Production or DEMO.

## Live Production evidence (read-only)

- `trg_legal_employee_activation` is currently `BEFORE UPDATE OF status` on `public.user_memberships`; a first ACTIVE EMPLOYEE/STAFF INSERT is not covered.
- The current trigger calls `public.legal_assert_action(NEW.user_id, ...)`. That helper rejects a caller whose `auth.uid()` differs from the employee subject, which conflicts with owner-driven employee activation.
- Production's `EMPLOYEE_ACTIVATION` requirement for `EMPLOYEE_AGREEMENT` is `required=true`, `enabled=false`. Therefore consent is not currently enforced by that requirement.
- The current SECURITY DEFINER trigger function has `search_path=public` in Production and `search_path=public, pg_temp` in DEMO.
- The existing employee RPC `mnty_business_employee_upsert` performs owner/HR authorization, tenant/business/branch validation, confirmed-email/Auth-user matching, permission-ceiling validation, and synchronizes the employee membership. This proposal does not replace those checks.

## Proposed design

- Keep actor authorization in the existing employee upsert RPC.
- Use a private SECURITY DEFINER helper only to verify the employee subject's required consent against the exact effective document version and content hash.
- Pin both new/updated function search paths to empty and fully qualify referenced objects.
- Cover first INSERT and UPDATE transitions of status/role into ACTIVE EMPLOYEE/STAFF.
- Revoke direct EXECUTE on the private helper from PUBLIC, anon, authenticated and service_role.
- Do not enable the currently-disabled legal requirement as a side effect.

## Tests added

Static source-contract tests verify the proposal's safety boundaries and trigger coverage. They do not execute PostgreSQL, prove the migration chain, or establish runtime RLS/trigger behavior.

## Blockers before deployment

1. Recover and reconcile the exact originating migration source for the live employee and legal objects.
2. Generate the migration through the Supabase CLI from the verified source baseline.
3. Apply only to an isolated staging project with separate owner and employee Auth identities.
4. Execute positive/negative cases: first activation, reactivation, exact consent present, consent absent, unpublished document, mismatched content hash, owner actor distinct from employee subject, wrong business/tenant/branch, suspension and termination.
5. Verify rollback and audit behavior, then recheck Production/DEMO parity.
6. Keep `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false` until those checks pass and the employee UI E2E gates are satisfied.

## Change boundary

No Production or DEMO schema, data, Auth, RLS, grant, Edge Function, secret, membership, or employee row was changed.

## UI error handling follow-up

The HR panel now translates legal RPC blockers into actionable Arabic messages:
- Missing consent directs the owner to have the employee accept the current agreement from the employee's own account.
- Missing/unpublished effective legal document directs the issue to legal administration.
- Legal authentication mismatch is distinguished from ordinary employee authorization failures.

A focused unit test suite covers these messages and is wired into source-verification CI. These are user-facing diagnostics only; they do not create a consent flow or bypass the database gate.

## Additional live legal-catalog check (read-only, 2026-12-04)

The Production `EMPLOYEE_AGREEMENT` record exists but is still `DRAFT`; it has no published version, no effective/published timestamp and no content hash. The corresponding `EMPLOYEE_ACTIVATION` requirement is `required=true`, `enabled=false`.

Consequently, enabling this requirement now would block employee activation without giving employees a published agreement to review and accept. Legal content approval, publication of a version with a verified content hash, and an employee-side authenticated acceptance flow are prerequisites. No legal record was changed.
