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

## Existing legal Edge Function integration and remaining pre-activation gap

Read-only Production inspection found these deployed functions:
- `legal-center` v5: lists published documents, effective versions, enabled required requirements and the caller's existing consents.
- `legal-consent` v4: verifies the bearer token with Supabase Auth and records consent through `record_legal_consent_backend`.
- `legal-gate` v5: invokes `legal_assert_action`.
- `legal-cms` v7: manages drafts and publication for legal administrators.

The current `legal-center` filters pending documents to enabled requirements that have a published document and effective version. The current `legal-consent` records consent for the authenticated user but does not verify an employee invitation against `business_employees`.

**Important lifecycle gap:** the current application exposes the employee legal gate only after the active EMPLOYEE/STAFF membership is loaded. A newly invited employee has no active employee membership until the owner activates it, while the activation trigger requires the employee's consent first. Therefore the current UI gate supports re-consent for already-active employees, but it does not yet close the first-activation loop.

A production-safe first-activation flow needs a dedicated authenticated onboarding endpoint that:
1. verifies the Auth email is confirmed;
2. matches it to an INVITED or ACTIVE `business_employees` row without trusting a client-supplied user ID;
3. returns only current required employee agreement versions;
4. records acceptance only for the authenticated invited employee and exact current version/hash;
5. is tested with separate owner and employee identities before the UI is enabled.

Also, the live `legal_publish_version` function enables required legal requirements for the published document type as part of publication. Publishing the currently-DRAFT employee agreement will therefore turn on enforcement automatically. This is an intentional but high-impact release transition and must happen only after the approved agreement text, employee-side acceptance path, and staging tests are ready.

The newly added React gate is consequently a re-consent gate for active employees, not proof that first activation is complete. It must remain feature-flagged off until the dedicated pre-activation endpoint is delivered and deployed.

## First-activation endpoint candidate

A new source-controlled Edge Function candidate now exists at `supabase/functions/employee-legal-onboarding/index.ts` with shared authorization/version-selection helpers and tests. It:
- verifies the bearer token using Supabase Auth and requires a confirmed email;
- matches that email against an `INVITED` or `ACTIVE` employee roster row, rejecting a row linked to a different Auth user;
- returns only enabled, required, published and effective EMPLOYEE_AGREEMENT versions;
- checks the exact version and SHA-256 content hash before recording acceptance through the existing service-role-only `record_legal_consent_backend` RPC;
- restricts browser origins through the Edge Function environment variable `EMPLOYEE_LEGAL_ALLOWED_ORIGINS`;
- bounds request and device metadata sizes.

This endpoint is a **candidate only**. It has not been deployed, has not been tested against a staging database, and requires the allow-list environment variable. The UI calls it only when `VITE_EMPLOYEE_LEGAL_CONSENT_ENABLED=true`; GitHub Pages explicitly builds with this flag false.

## Staging cost gate

Creating a Supabase development branch from Production has a recurring compute cost of **USD 0.01344 per hour**. The user has explicitly requested zero-cost work, so no branch will be created and no paid staging resource will be used. Staging integration testing remains blocked; use a genuinely free local PostgreSQL environment if one becomes available.


## Additional source hardening (no Production writes)

A read-only Production schema/function check confirmed:
- `legal_requirements.target_audience` is a scalar text value and is currently `EMPLOYEE` for this action.
- `legal_documents.target_audience` is a text array.
- `legal_effective_version(text,text,uuid)` selects the highest published/effective version across all documents matching the requested audience and the specific business sector. Passing a NULL business ID bypasses its sector filter.
- Production currently has 10 businesses with no populated `settings.sector`, while the employee agreement is still a DRAFT with no published version.

The candidate has been tightened accordingly:
- The onboarding selector now evaluates every invited/active business scope separately and selects one effective version per business, mirroring the database resolver's ordering.
- Requirement audience and document audience must both permit EMPLOYEE or ALL. Misconfigured audiences fail closed.
- The selector does not fall back to an older document version when the latest effective version has an invalid content hash.
- A missing business scope is rejected; the SQL proposal raises a blocker instead of allowing the database resolver's NULL-business sector bypass.
- Consent reads are limited to the authenticated user and the set of candidate document IDs.
- Malformed request bodies are rejected and unexpected database errors are returned to clients as a generic server error instead of exposing raw Postgres/PostgREST messages.
- An endpoint source-contract test is now wired into source-verification CI.

## Remaining integrity blocker: concurrent consent writes

Read-only inspection of Production's `record_legal_consent_backend` confirms that it always inserts a new `user_consents` row and a `consent_audit_log` row. The table has no unique constraint for (user, document, version). Sequential retries are handled by the candidate's pre-read, but simultaneous requests can still create duplicate acceptance/audit rows; publishing a new version between the candidate read and the RPC call can also cause a stale version to be recorded (the activation trigger should still block activation against the newer version).

Before release, replace the direct generic RPC call with a transactionally idempotent employee-consent RPC that:
1. serializes on the authenticated user/document/version key (for example, a transaction-scoped advisory lock);
2. revalidates the exact current effective version and audience in the same transaction;
3. returns the existing accepted consent without inserting a duplicate when the same version was already accepted;
4. writes a new consent and audit row only after those checks pass.

That database function must be generated as a real migration, reviewed against the full Production migration history, and tested in isolated PostgreSQL staging. It is intentionally not applied or deployed from this source-only branch.

## Current release boundary

The new source changes are still a draft candidate. No database writes, Edge Function deployments, secret changes, UI flag changes, Production/DEMO data changes, or paid resources were used to produce them. Keep both employee flags false.


A second read-only membership aggregate found two existing active memberships without a business scope: one `EMPLOYEE` and one `STAFF`. The candidate SQL helper will reject an activation transition for either row while the employee requirement is enabled, because a NULL business ID bypasses sector filtering in the current effective-version resolver. These two legacy memberships require an explicit ownership/business-scope decision before the requirement is enabled; do not backfill them automatically.


## Transactional idempotent consent RPC proposal (source-only)

A further read-only review of the live `record_legal_consent_backend` confirmed that every call inserts a fresh `user_consents` row and a `consent_audit_log` row. There is no unique key for (user, document, version), so client-side pre-reads cannot prevent duplicate writes under concurrency.

A second review-only SQL proposal, `supabase/proposals/P3_EMPLOYEE_LEGAL_CONSENT_IDEMPOTENT_RPC.sql`, now sketches a replacement RPC:
- service_role execution only; browser roles are explicitly revoked;
- requires a confirmed, non-anonymous Auth identity and an eligible invitation/active roster row matching the Auth email and business scope;
- serializes same-user/document/version attempts with a transaction-scoped advisory lock;
- locks the employee roster, business, and exact legal document/version rows; requirement configuration is read without row locks to avoid reversing the live publisher's document-before-requirement lock order; the function then re-resolves the effective version and verifies audience, business sector, and 64-character content hash;
- returns the existing accepted EMPLOYEE consent without adding a second consent or audit row;
- writes the consent and matching audit event in the same database transaction for first acceptance;
- bounds device metadata and session identifier sizes in the database as well as in the Edge Function.

The Edge Function candidate now calls this RPC with the selected business scope and the exact supported parameter list. It no longer calls the generic non-idempotent consent RPC.

A static contract suite was added at `supabase/proposals/P3_EMPLOYEE_LEGAL_CONSENT_IDEMPOTENT_RPC.test.mjs` and wired into source-verification CI. This only verifies source contracts; it does not prove PL/pgSQL compilation, lock behavior, row-level authorization, or concurrency semantics. The proposal still requires PostgreSQL integration tests in isolated staging before it can become a migration.

## Additional known limitations

- The candidate assumes the employee roster row remains the authoritative pre-membership invitation record. This must be confirmed against the final invitation lifecycle and any invitation-expiry/revocation policy.
- The current Production legal publisher automatically enables required requirements on publication. The agreement cannot be published as a harmless content-only action.
- The current Production businesses have unset sector metadata; global agreements with empty sector scope work, but sector-specific agreements must remain blocked until each business sector is correctly classified.


## Migration provenance reconciliation — read-only, 2026-12-04

A direct read-only comparison was completed between the repository branch and the live Production migration ledger:

- Production reports **328 applied migration entries**; the latest entries include `20261203195838_platform_admin_registry_boolean_guard` and `20261203195847_platform_admin_helper_registry_only`.
- The checked-out source branch tracks only **4 SQL files** under `supabase/migrations`. The three recent migration files are present in the Production ledger; the remaining tracked file is a legacy master-schema snapshot, not a replacement for the ordered live migration history.
- Production's legal engine was introduced and hardened by a sequence of migrations beginning with `phase30_legal_agreements_engine`, followed by publishing/gates, consent backend, ACL, search-path and Edge-only hardening migrations. Those source SQL files are not present in this branch's migration directory.
- The repository's `DATABASE_SCHEMA_REPORT.md` still describes an 11-table schema from 2026-11-10, while the live project inventory is substantially newer and larger. That report is not a valid current schema baseline.

**Decision:** do not generate or apply a production migration from the four tracked files, and do not use `migration repair` to conceal the missing source history. Recover the exact ordered SQL for the live 328-entry history (or obtain a verified schema dump plus provenance), reconcile it against the branch, then generate the P3 migration from that baseline. This is a release blocker, not a documentation-only discrepancy.

## Concurrency review — lock-order hazard found in the RPC proposal

A source-level lock-order review found a possible deadlock between the new idempotent RPC proposal and the live `legal_publish_version` function:

- The first proposal version locked enabled `legal_requirements` rows with `FOR SHARE` before locking the selected `legal_documents` and `legal_document_versions` rows.
- The live publisher locks/updates the draft version, then the document, and only afterward updates `legal_requirements` to enable enforcement.
- If publication and employee acceptance overlap, the consent transaction can hold a requirement lock while waiting for a document lock, while the publisher holds the document lock while waiting for the requirement lock. PostgreSQL can detect and abort one transaction.

This does not establish an authorization bypass, but it can cause an avoidable failed consent or publication operation under concurrency. **The initial lock inversion was corrected in the source candidate:** requirement rows are now read without row locks, while the selected document/version and employee/business rows remain locked. The activation trigger remains the final enforcement authority and re-evaluates the then-current requirement state. This removes the identified requirement-before-document lock cycle in the candidate's explicit locking sequence, but the proposal is still not proven deadlock-free. Compile it and run two-session acceptance/publication concurrency tests before migration.

## Zero-cost execution boundary reaffirmed

- No Supabase branch, staging project, paid compute, paid CI, or external test service was created or used.
- Production and DEMO remain read-only; no schema, data, Auth, RLS, grants, secrets, legal publication, feature flags, or Edge Function deployment was changed.
- `EMPLOYEE_MANAGEMENT_ENABLED` and `EMPLOYEE_LEGAL_CONSENT_ENABLED` remain false.
- The SQL proposals remain review-only. Their static tests do not substitute for PostgreSQL compilation, trigger integration, RLS verification, or concurrency testing.


## Follow-up source adjustment after lock-order review

The idempotent RPC proposal no longer takes `FOR SHARE` locks on `legal_requirements`. The live publisher's lock sequence is document/version first and requirement update afterward; the consent path now avoids acquiring requirement locks ahead of its document/version locks. The employee activation trigger remains authoritative and re-evaluates currently enabled required documents at activation time. A static source-contract assertion now guards against reintroducing requirement-row locking in that early cursor query.

This is a source-level deadlock-risk reduction only. It is not PostgreSQL proof: exact lock acquisition order under the planner, trigger interactions, and concurrent publish/accept behavior still require local or staging two-session tests. No staging resource was created because the work must remain zero-cost.


## CI regression found and fixed — 2026-12-04

The exact-head Source Verification run for the earlier P3 candidate reached the employee legal consent unit suite and failed one existing test: `deduplicates repeated document versions`. The normalizer rejected a repeated identical document/version row instead of returning one canonical row.

The source fix now:
- deduplicates byte-equivalent logical document/version payloads;
- rejects conflicting payloads for the same document/version key (including a different content hash);
- retains all existing fail-closed validation for missing IDs, invalid version numbers, empty content, and malformed SHA-256 hashes.

The test suite now includes both identical-duplicate and conflicting-duplicate cases. The six focused tests were executed locally with Node 22 using the current source and all **6/6 passed**. GitHub Actions was not rerun for this fix to honor the zero-cost constraint. The earlier CI run remains recorded as failed; this local result is not represented as an Actions pass.


## Migration-source repository correction — 2026-12-04

The earlier note that this mirror repository tracks only four SQL migration files is accurate for `MantiqaTiX/mantiqatiX`, but it is not the complete deployment-source inventory. The canonical application/deployment repository is `MantiqaTiX/Manty`; its current migration recovery track is PR [#1245](https://github.com/MantiqaTiX/Manty/pull/1245).

Read-only checks against that repository and the live Production migration ledger establish:
- The recovery branch `audit/p1-backend-live-recheck-20261203` contains 272 files under `supabase/migrations`.
- Production has 328 applied migration rows.
- PR #1245 reports 0/89 exact required source version IDs matched to the Production ledger. It recovered 11 later live SQL statements exactly, but this is not full migration-history reconciliation.
- The live Production ledger contains 17 `phase30_legal_*` migrations dated 2026-09-21, including the legal engine, publish/gates, business gate, audit bridge, CMS grants, auto-enforcement, consent backend, ACL, search-path and private-admin hardening. Those exact `phase30_legal_*` source filenames are not present in the checked 272-file recovery branch. Later legal migrations RC481, RC482, RC483 and RC924 are present but do not replace the missing initial legal engine history.

Therefore, the legal migration provenance blocker remains, but its accurate description is: **the mirror has four tracked migration files; the canonical deployment repository has a larger but still unreconciled source set; the live legal-engine migration sequence is not fully recovered by the current branch.** Do not generate a final P3 migration from the mirror or assume the 272-file recovery branch is a complete baseline.

The live Production function/trigger definitions were re-read (read-only):
- `trg_legal_employee_activation` is `BEFORE UPDATE OF status` only on `public.user_memberships`.
- Its deployed function calls `legal_assert_action(NEW.user_id, 'EMPLOYEE_ACTIVATION', NEW.business_id)`; the helper rejects a distinct authenticated actor/employee subject mismatch.
- `mnty_business_employee_upsert` creates or updates the membership inside its transaction; the first ACTIVE membership insert is not covered by the current trigger.
- `legal_effective_version(text,text,uuid)` has `search_path=public`, and a NULL business ID bypasses sector filtering.
- `legal_publish_version` updates the version, document, and then enables matching required legal requirements. Publishing the employee agreement remains an enforcement transition.

This evidence supports the P3 trigger-gap diagnosis but does not replace recovery of the exact legal migration sources or PostgreSQL integration testing.


## Second lock-order finding and correction — 2026-12-04

The first lock-order adjustment removed the `legal_requirements`-before-document lock, but a subsequent read-only `EXPLAIN (COSTS OFF, VERBOSE)` of the live publisher's row-locking SELECT and the proposal's row-locking SELECT exposed another inversion:

- Live `legal_publish_version` plan: index scan/lock on `legal_document_versions` first, then `legal_documents`.
- Earlier employee-consent proposal plan: `legal_documents` first, then `legal_document_versions`.

The proposal has now been changed to take two explicit locks in the observed publisher order:
1. `SELECT ... FROM public.legal_document_versions ... FOR SHARE`;
2. `SELECT ... FROM public.legal_documents ... FOR SHARE`;
3. re-resolve the effective version after both locks.

The business row remains locked before the legal rows; requirement rows remain read without locks. The static contract test now asserts version-before-document order and rejects the prior combined `FOR SHARE OF d, v` query. The seven focused source assertions were independently evaluated against the current SQL/test source and passed **7/7**.

This is stronger evidence than the earlier source-only lock-order claim, because it uses the actual Production query plans. It is still not a concurrency proof: PostgreSQL transaction tests with simultaneous acceptance and publication are required before this RPC can become a migration. No Production/DEMO write or paid staging resource was used.


## Static-test regex correction — 2026-12-04

Reviewing the newly added lock-order assertions found that several regex literals had been over-escaped, which would make the source-contract test look for literal backslashes rather than the intended SQL tokens. Those assertions now use standard JavaScript regex escapes for literal dots and cross-line matching. The exact test file passed local `node --check`. The seven lock-order/ACL source assertions were separately evaluated against the latest SQL and test contents and passed **7/7**. The Node test runner has not been run against the complete repository because no local PostgreSQL/repo checkout is available; do not report a full suite pass.
