# Production Readiness

## Status: BLOCKED — review proposals only

No Production database, Auth configuration, RLS policy, trigger, grant, Edge Function, secret, Storage rule or deployment was changed in this cycle.

## Gate assessment

| Area | State | Evidence / blocker |
|---|---|---|
| Architecture | Partial | Business/branch model, ownership trigger and authorization layers inspected |
| Source & dependencies | Partial | Current app and deployed DB contracts inspected; legacy Edge Function callers need inventory |
| Database | Partial | RLS and trigger inventory complete; proposals not staging-tested |
| Backend | Partial | Current catalogue Edge Function has registry checks; legacy RPC and Edge Function mismatches remain |
| Frontend | Partial | Existing owner client guard is CI-green; no new UI changes in this cycle |
| Integration | Blocked | Proposals not applied to staging; direct PostgREST and onboarding tests pending |
| Testing | Partial | Source-level contract tests added; no database integration tests |
| Security | Blocked | Business-owner trigger and platform-root mismatches require review |
| Deployment & operations | Blocked | No approved migration, staging validation, rollback rehearsal or production change |

## Explicit release blockers

1. Run both SQL proposals on staging and test every identity in TESTING.md.
2. Reconcile catalogue RPC and legacy Edge Function platform-root checks against the private registry.
3. Verify the combined item+price RPC cannot bypass the Edge Function release gate.
4. Review all 69 authenticated SECURITY DEFINER findings by function and caller.
5. Verify the anonymous public ad RPC is intentional and bounded; test abuse controls.
6. Review anonymous access warnings and default-deny tables.
7. Enable leaked password protection after the account owner approves the Auth setting change.
8. Verify environment variables before removing browser client defaults.
9. Obtain explicit approval before any Production DDL, Auth setting or Edge Function deployment.

A successful frontend build is not a Production security sign-off.
