# MantiGO Production-to-Proposal Drift — 2026-12-04

## Executive finding

The repository already contains a reviewed, proposal-only registry guard set:
`supabase/proposals/MANTIGO_GLOBAL_ADMIN_GUARDS.sql`
and a static test:
`supabase/proposals/mantigo-global-admin-guards.test.mjs`.

The live Production definitions inspected on 2026-12-04 do **not** match that proposal for four global MantiGO admin/finance RPCs.

This is not merely missing documentation. It is a Production-to-source authorization drift and remains a release gate.

## Verified live mismatches

| RPC | Live Production authorization | Proposal authorization |
|---|---|---|
| `get_mantigo_admin_dashboard_backend` | Active membership in ADMIN/SUPER_ADMIN/OWNER/BUSINESS_OWNER/MANAGER/OPERATIONS/OPERATIONS_MANAGER | `mnty_can_platform_admin()` |
| `get_mantigo_admin_financial_report_backend` | Active membership role selected from SUPER_ADMIN/OWNER/BUSINESS_OWNER/ADMIN/OPERATIONS/OPERATIONS_MANAGER | `mnty_can_platform_admin()` |
| `expire_stale_mantigo_rides_backend` | Active membership in ADMIN/SUPER_ADMIN/OWNER/BUSINESS_OWNER/MANAGER/OPERATIONS/OPERATIONS_MANAGER | `mnty_can_platform_admin()` |
| `settle_mantigo_captain_backend` | Active membership in ADMIN/SUPER_ADMIN/OWNER/BUSINESS_OWNER/ACCOUNTANT/FINANCE_MANAGER/FINANCE | `mnty_can_platform_admin()` |

For each live definition:
- SECURITY DEFINER is enabled.
- EXECUTE is granted to authenticated; anon is not granted EXECUTE.
- The caller-supplied actor ID is bound to `auth.uid()`.
- The role check is not equivalent to the private platform-admin registry check.
- The functions execute platform-wide reads or mutations rather than restricting every row to the caller's tenant/business/branch.

The four operations include platform-wide ride counts and financial totals, stale ride expiry, and captain settlement.

## Why the proposal is not yet applied

The existing proposal explicitly says it is not a Supabase migration and must not be applied until:
- the 328-row Production migration history is reconciled;
- a CLI-generated migration is created;
- isolated staging tests pass.

The repository's existing static test checks the proposal's registry guard, empty search_path, and grants. That static test does not prove that Production has received the proposal.

No Production migration, function, grant, or data change was made during this review.

## Required release sequence

1. Reconcile the four live function definitions with the existing proposal and current migration source.
2. Verify all callers and operational workflows; specifically confirm whether any scheduler or service integration depends on the current broad membership predicate. A read-only check of `cron.job` found no direct cron command reference to the two inspected dashboard/expiry RPC names; this does not exclude other schedulers or external callers.
3. In an isolated Supabase branch, test:
   - registered platform admin can read dashboard and financial report;
   - registered platform admin can expire stale rides and settle eligible captain balances;
   - ordinary BUSINESS_OWNER, MANAGER, OWNER, ADMIN, FINANCE and OPERATIONS members are denied unless explicitly registered in `private.platform_admins`;
   - anonymous caller is denied;
   - wrong actor ID is denied;
   - no mutation occurs on denial;
   - audit and settlement journal invariants remain intact.
4. Verify the static proposal tests and add dynamic database authorization tests.
5. Generate a migration from the reconciled source; review exact SQL and rollback plan.
6. Obtain explicit Production approval before applying.

## Related findings

- `MANTIGO_RIDE_EXPIRY_SCOPE_FINDING_20261204.md`
- `MANTIGO_INDRIVE_ADDITIONAL_RPC_FINDINGS_20261204.md`
- `PAYMENT_PIPELINE_SECURITY_REVIEW_20261204.md`

## Status

- Live read-only comparison: completed for four RPCs.
- Repository proposal and static test: already present and reviewed.
- Production parity: not established; live mismatch verified.
- Isolated database tests: not yet run.
- Production remediation: not applied.
- Release decision: **blocked pending migration reconciliation and isolated tests**.

## Additional runtime schema defect — financial report

The live `get_mantigo_admin_financial_report_backend` definition and the original repository proposal both referenced `mantigo_financial_ledger.amount` and `captain_amount`. A read-only Production schema query confirms those columns do not exist. The live ledger uses `gross_amount`, `commission_amount`, and `captain_net_amount`.

Consequently, the current financial-report RPC is expected to fail when its PL/pgSQL query is first executed with an undefined-column error; the authorization-only proposal would have preserved that defect. The proposal has now been corrected on the P4 branch to use:
- `gross_amount` for gross and paid amounts;
- `commission_amount` for commission;
- `captain_net_amount` for settled and unsettled captain amounts.

A static regression assertion was added to `mantigo-global-admin-guards.test.mjs` to reject the stale column names. This is still proposal-only. Before promotion, run the report in isolated staging against seeded ledger rows and reconcile every returned total with direct aggregate queries.

