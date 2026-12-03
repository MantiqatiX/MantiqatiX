# P3 Owner, Employee and Authorization Reconciliation — 2026-12-03

## Evidence scope

This checkpoint compares the live Production and DEMO Supabase projects with the current GitHub source. Database queries were read-only. No employee, user, membership, role, Auth, RLS, grant, or business rows were created or changed.

Projects:
- Production: `moyhiluyhjsujhwlyeuu` — MANTIQATIX FINAL.
- DEMO: `lkijdgqanbqjudiducjt` — MantiqatiX-DEMO.

## P3.1 account profile delivery

PR #122 is merged and deployed (commit `61d27a88834811f6fa078f0d1c740d927d64b30c`).

The signed-in Supabase identity now has a dedicated profile panel. It:
- reads display name and contact phone from the current Auth user's user-editable metadata;
- checks the current user using `auth.getUser()` and requires the returned ID to match the panel's user ID before saving;
- keeps the login email read-only in this slice;
- explicitly labels the contact phone as unverified;
- never interprets user metadata as a role, tenant, business, branch, membership or permission;
- bypasses legacy DEMO customer/subscriber profile records for Supabase-authenticated users.

The following GitHub Actions runs completed successfully:
- PR source verification and Pages build.
- Post-merge Pages build/deploy runs `47208849887` and `47208851620`.

## Live database observations

### Migration history

Latest read-only migration-list observations:
- Production: 328 migration entries.
- DEMO: 17 migration entries.

The previously recorded Production count of 326 is historical and is superseded by the current read-only result. Migration counts do not prove source completeness.

### Employee tables and direct access

Both Production and DEMO contain:
- `public.business_employees`
- `public.business_job_positions`

Both tables have RLS enabled. Neither table has direct RLS policies or direct authenticated table grants in the observed grant inventory. The browser must not perform direct employee-table CRUD. The intended interaction surface is the authenticated, scope-checked RPC contract.

The employee row count in DEMO was zero during this audit.

### Employee RPCs

Both databases expose the same inspected function signatures and matching definition fingerprints for:

| Function | Purpose |
|---|---|
| `mnty_business_employee_list_scoped` | Read employees and positions by tenant/business/branch scope |
| `mnty_business_employee_position_upsert` | Create/update a job position and its permission ceiling |
| `mnty_business_employee_upsert` | Invite/link/update an employee and synchronize the EMPLOYEE membership |
| `mnty_business_employee_permission_ceiling_allows` | Enforce the actor's delegation ceiling |
| `mnty_business_employee_permissions_subset` | Ensure overrides remain a subset of a position template |

The inspected user-facing RPCs deny `anon`. The list/upsert functions permit authenticated invocation but validate the actor, business/tenant relationship, branch relationship, and relevant HR permission in their function bodies. The employee-upsert contract requires a confirmed Auth user for ACTIVE status. Permission JSON accepts only a constrained `modules` document; platform-level scope flags are not accepted as employee permissions.

### DEMO authorization checks executed without row changes

- Positive: an existing active OWNER identity read the scoped list response for its own business/branch; the response contained JSON arrays for both employees and positions.
- Negative: an authenticated identity with no matching membership was denied with `BUSINESS_HR_FORBIDDEN`.
- Negative: existing MANAGER and STAFF test identities were denied employee-list management access with `BUSINESS_HR_FORBIDDEN`. These roles must not be silently treated as HR administrators.
- Permission subset: allowed subset = true; permission escalation = false; platform-scope metadata payload = false. The same three outcomes were verified in Production and DEMO.

The test calls were read-only. No employee row was inserted and no membership/permission was changed.

## Source reconciliation blocker

The current repository tree contains four SQL files under `supabase/migrations`. None of those current tracked files contains the live employee table and RPC definitions inspected above. Production has 328 migration-history entries, while the current tracked migration directory does not contain the complete historical chain.

The exact original migration(s) that introduced the employee schema and RPCs have not yet been proven. It would be unsafe to:
- invent a new migration that duplicates live Production objects;
- replay the repository's small current migration folder against Production;
- connect the owner portal directly to employee tables;
- expose Manager/Staff HR operations based only on a client role label.

## Current frontend integration state

The owner portal authenticates with Supabase OTP, loads only the caller's active memberships, and uses the catalog administration Edge Function for business/catalog operations. Its catalog read roles include employee/staff roles, while catalog write roles exclude them. However, it does not currently provide a complete HR screen for job positions, invitations, employee status, or employee permission templates.

P3 remains incomplete. The following gates remain:
1. Trace each live employee table, trigger, constraint, grant, RPC and dependency to its originating Production migration/source.
2. Add an exact source-tracked schema/function contract and CI tests after that reconciliation; do not create overlapping Production migrations.
3. Implement an HR interface in the owner portal that calls only the validated RPC layer and presents branch scope clearly.
4. Validate owner positive access, unassigned-user denial, manager/staff denial or explicit permission-grant cases, confirmed Auth-user invitation/activation, membership synchronization and revocation.
5. Run end-to-end journeys with separate customer, owner, manager, staff and registered platform-admin accounts.
6. Only then assess phone verification, durable application profile storage, and final P3 production acceptance.

## Production boundary

No Production or DEMO database mutation was performed in this audit. No schema or migration was applied, no Auth provider setting was changed, and no Edge Function was deployed. The only application change in this P3 checkpoint is the already-merged frontend account-profile work from PR #122.


## Detailed live source snapshot

The captured Production employee table/function reference (explicitly not a migration and not for execution) is recorded in [docs/reference/live-production-employee-module/employee_module_reference_snapshot_20261203.md](reference/live-production-employee-module/employee_module_reference_snapshot_20261203.md). It includes table columns, constraints, indexes, RLS/force-RLS state, grants, the legal trigger, all seven inspected function definitions, and the external dependencies that still require provenance mapping.


## P3 employee UI candidate — PR #125 (2026-12-03)

The owner employee-management panel candidate passed source-verification and GitHub Pages build CI. It is deliberately **feature-flagged OFF** in the Pages build and `.env.example`; the flag accepts only the exact string `true`, and all missing/other values fail closed. The production UI therefore remains closed until the separate release gate is satisfied.

The candidate supports scoped roster reads, conservative job-position creation, INVITED roster records and status-change requests through existing authenticated RPCs. It does not send email invitations. The invited person must register/confirm the same email through OTP/Google before the owner can request activation. It does not yet contain an employee self-service acceptance screen or dedicated employee dashboard.

Do not change `VITE_EMPLOYEE_MANAGEMENT_ENABLED` to `true` until [docs/P3_EMPLOYEE_MANAGEMENT_RELEASE_GATE_20261203.md](P3_EMPLOYEE_MANAGEMENT_RELEASE_GATE_20261203.md) is satisfied with separate owner and employee test identities. Production and DEMO database schema, Auth, RLS, grants, rows and Edge Functions remain unchanged.


## Follow-up verification — profile visibility and customer bootstrap (2026-12-03)

### Supabase-authenticated profile visibility

PR #127 is merged and deployed (commit `2a769cf5fb9ff3fdfc39386f8f705cf1fc06da5f`). The Auth flow intentionally leaves the application role as `guest` until server-backed membership authorization is complete. The Navbar now distinguishes an unauthenticated guest from a guest-role session with a valid `supabaseUserId`, and exposes the existing profile modal for the latter. This is a display/navigation fix only; it does not assign or infer an application role.

Validation:
- Profile visibility helper tests passed for guest/no identity, guest/valid Supabase identity, and non-guest role states.
- Source Verification run `47214186160` passed.
- Pages build/deploy runs `47214186039`, `47214445946`, and `47214444261` passed, including canonical site and 404 smoke checks.

### Customer membership bootstrap

Read-only inspection of the live Production `auth.users` triggers and function definitions verified:
- Trigger `on_mnty_auth_user_created_customer_membership` invokes `private.handle_auth_user_customer_membership()`.
- Both trigger/helper functions are SECURITY DEFINER with an empty `search_path`.
- Anonymous Auth users are excluded.
- `private.ensure_customer_membership_for_user` is idempotent and inserts only `CUSTOMER`, status `ACTIVE`, tenant `MNTY-PLATFORM`, null business/branch and empty permissions.
- Direct execution of the private helper is not granted to anon/authenticated callers.

This confirms the normal Auth signup path provisions the customer baseline only; it does not assign owner, employee, manager or platform-admin roles.

### Durable profile storage status

The Production schema contains `public.user_profile_media` and `public.user_consents`, but no generic `profiles`, `user_profiles`, or `account_profiles` table. The current profile feature stores display name and contact phone in the authenticated user's editable Auth `user_metadata`. This is suitable only for display/contact metadata, not a complete application profile or authorization source. Phone verification, email change confirmation and durable profile-table design remain open. No profile table migration has been applied.



## Live recheck — 2026-12-04

## P3 live recheck — 2026-12-04

## Live recheck — 2026-12-04

- **AUTHENTICATION:** Google OAuth and Email OTP are already implemented in the main application. P3 does not need a parallel login system.
- **PROFILE:** the signed-in profile panel saves display name/contact phone to Auth `user_metadata` after matching `auth.getUser().user.id` to the panel user ID. Phone is unverified; email change is not implemented; Production has no general-purpose `profiles`/`user_profiles`/`account_profiles` table.
- **EMPLOYEE UI:** the owner HR candidate is present in main but `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false`; keep it disabled pending owner/confirmed-employee E2E. The UI creates an INVITED roster record but does not send invitation email.
- **LIVE MIGRATION PROVENANCE:** Production has 328 migration-ledger entries. None of the recorded migration names identifies the employee module. The current repository's four tracked SQL migrations do not contain the live employee table/RPC definitions; originating source remains unproven.
- **PRODUCTION/DEMO PARITY:** the five inspected employee RPC/helper definitions have matching signatures and MD5 fingerprints. `legal_gate_employee_activation()` differs in configuration: Production `search_path=public`; DEMO `search_path=public, pg_temp`. Both are SECURITY DEFINER.
- **ACTIVATION TRIGGER:** the live trigger is `BEFORE UPDATE OF status` only. A first ACTIVE EMPLOYEE/STAFF membership INSERT does not invoke it. On a reactivation UPDATE, the trigger calls `public.legal_assert_action(NEW.user_id,...)`; that helper compares `auth.uid()` with the subject and may reject an owner actor with `LEGAL_AUTH_MISMATCH`. A controlled read-only DEMO call using distinct dummy actor/subject UUIDs returned that exact error. Production's `EMPLOYEE_AGREEMENT` requirement is `required=true, enabled=false`; the consent loop is therefore currently disabled, but the actor/subject mismatch still precedes it.
- **TRIGGER STATE:** Production trigger is enabled (`tgenabled='O'`), owned by `postgres`, SECURITY DEFINER, and not executable directly by `anon`, `authenticated`, or `service_role`.
- **CANDIDATE:** `supabase/proposals/P3_EMPLOYEE_ACTIVATION_LEGAL_GATE.sql` proposes a private subject-consent helper, empty SECURITY DEFINER search paths, and INSERT + status/role transition coverage. It is explicitly a review proposal, not a migration, and has not been applied. Static contract tests are added alongside it.
- **NO PRODUCTION/DEMO MUTATION:** no schema, trigger, function, grant, Auth setting, membership, employee row, or secret was changed during this recheck.
- **NEXT GATES:** reconcile the historical migration source; generate any eventual migration with Supabase CLI; test first activation, reactivation, required-consent present/missing, owner denial and cross-scope denial in an isolated staging project with separate test identities. Do not enable the employee UI before those gates pass.

---


