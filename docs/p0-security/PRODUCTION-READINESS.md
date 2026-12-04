# Production Readiness

## Status: BLOCKED — review proposal only

No Production database, Auth configuration, RLS policy, grant, Edge Function, secret, Storage rule or deployment was changed in this cycle.

## Gate assessment

| Area | State | Evidence / blocker |
|---|---|---|
| Architecture | Partial | Business/branch model and dual enforcement points identified |
| Source & dependencies | Partial | Current app and deployed DB contracts inspected; remaining RPC callers need inventory |
| Database | Partial | RLS inventory complete; scope proposal not staging-tested |
| Backend | Partial | Edge Function has identity/membership checks; catalogue RPC registry mismatch remains |
| Frontend | Partial | Existing owner client guard is CI-green; no new UI changes in this cycle |
| Integration | Blocked | Proposal not applied to staging; direct PostgREST tests pending |
| Testing | Partial | Source contract test added; database integration matrix pending |
| Security | Blocked | RPC platform-root mismatch and broad advisor findings require review |
| Deployment & operations | Blocked | No approved migration, staging validation, rollback rehearsal or production change |

## Explicit release blockers

1. Resolve all catalogue RPC platform-root checks against the private registry.
2. Verify the disabled combined item+price RPC cannot bypass the Edge Function release gate.
3. Run the RLS proposal on staging and test every identity in TESTING.md.
4. Review all 69 authenticated SECURITY DEFINER findings by function and caller.
5. Verify the anonymous public ad RPC is intentional and bounded.
6. Review anonymous access warnings and default-deny tables.
7. Enable leaked password protection after the account owner approves the Auth setting change.
8. Verify environment variables before removing browser client defaults.
9. Obtain explicit approval before any Production DDL, Auth setting or Edge Function deployment.

A successful frontend build is not a Production security sign-off.
