# P3 Employee Management Release Gate — 2026-12-03

## Current release status

- Candidate: PR #125 — owner employee-management panel, scoped RPC client and response-normalization tests.
- CI status at the time of this checkpoint: source verification and Pages build succeeded.
- Production UI status: **disabled by default**. The Pages workflow explicitly sets `VITE_EMPLOYEE_MANAGEMENT_ENABLED='false'`.
- No Production or DEMO schema, Auth, RLS, grants, memberships, employee rows, secrets or Edge Functions were changed for this candidate.

## Candidate functionality

- Lists positions and employees only via `mnty_business_employee_list_scoped`.
- Creates job positions with a conservative `HOME:view` permission template.
- Creates roster records with status `INVITED`.
- Requests status changes through `mnty_business_employee_upsert`; final authorization and business/branch scope validation remain in the database.
- Does not accept browser-supplied user IDs or role claims as authorization.
- Preserves server-returned permission overrides when requesting status changes.

## Explicit limitations

This UI does **not** send invitation emails. The invited person must create/confirm an Auth account using the same email through the existing OTP or Google flow. There is no employee self-service acceptance screen or employee operational dashboard. The current DEMO environment has no spare confirmed Auth identity suitable for a non-destructive end-to-end activation test.

## Mandatory gates before enabling the flag

1. Sign in as an approved OWNER identity in an isolated test business/branch and verify the roster is scoped to that business/branch only.
2. Create a temporary job position and verify the server persists the restricted `HOME:view` permission ceiling.
3. Create an `INVITED` roster entry for a dedicated test email; verify no account/member is activated prematurely and no invitation mail is claimed to have been sent.
4. Sign up/sign in with that exact email using OTP or Google; verify that email is confirmed.
5. As the owner, request activation; verify the server requires the exact confirmed Auth user and matching email.
6. Verify the resulting EMPLOYEE membership is scoped to the intended tenant/business/branch and its permissions remain within the position ceiling.
7. Sign in as the employee. Verify permitted read-only behavior and deny cross-business, cross-branch, finance, catalog-write and platform-admin operations.
8. Verify suspension/termination removes or disables active membership access; confirm the former employee can no longer access the business.
9. Run owner, employee, manager, staff, customer and unassigned-user browser E2E tests, then repeat CI and post-deployment smoke tests.

## Stop conditions

Keep `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false` if cross-business/branch access is possible, HR permissions are granted based only on a client role, the confirmed-email/user link is not exact, membership synchronization/revocation is unproven, or any feature requires direct browser writes to employee tables.

The exact originating migration chain for the employee schema/RPCs still requires full historical source reconciliation. The live snapshot under `docs/reference/live-production-employee-module/` is reference-only and is not an executable migration. This provenance item does not prevent a feature-flag-off code merge, but it remains open before claiming a reproducible fresh deployment.


## Additional P3 release gate — employee activation legal lifecycle (2026-12-04)

- The live `trg_legal_employee_activation` currently fires only `BEFORE UPDATE OF status` on `user_memberships`; it does not cover the first ACTIVE EMPLOYEE/STAFF membership INSERT.
- The trigger passes the employee subject ID to `public.legal_assert_action`. A read-only DEMO call with distinct actor/subject IDs returned `LEGAL_AUTH_MISMATCH`, consistent with the caller/subject guard in that helper. This can block reactivation updates by an owner.
- Production has an `EMPLOYEE_AGREEMENT` row marked required but disabled. Do not describe employee consent as currently enforced.
- Production and DEMO also differ in the trigger function's SECURITY DEFINER search_path configuration.
- A review-only SQL proposal and static contract test are available at `supabase/proposals/P3_EMPLOYEE_ACTIVATION_LEGAL_GATE.sql` and `.test.mjs`. They are not a migration and have not been applied.
- Before enabling `VITE_EMPLOYEE_MANAGEMENT_ENABLED`, verify first activation, reactivation, consent present/missing, exact confirmed-email linking, suspension/termination revocation, and cross-tenant/business/branch denial in isolated staging with separate owner and employee identities. Keep the flag false until all tests pass.
