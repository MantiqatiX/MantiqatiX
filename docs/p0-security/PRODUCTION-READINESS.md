# Production Readiness

## Status: BLOCKED — draft source changes and review proposals only

No Production database, Auth configuration, RLS policy, trigger, grant, Edge Function, secret, Storage rule or deployment was changed in this cycle.

## Gate assessment

| Area | State | Evidence / blocker |
|---|---|---|
| Architecture | Partial | Business/branch model, ownership trigger and authorization layers inspected |
| Source & dependencies | Partial | Five deployed Edge Functions recovered; exact-head CI pending |
| Database | Partial | RLS and trigger inventory complete; four SQL proposals not staging-tested |
| Backend | Partial | Registry checks patched in four legacy Edge Functions plus branch admin; catalogue RPC and private approval/legal RPC changes remain proposals |
| Frontend | Partial | Existing owner client guard is CI-green; no new UI changes in this cycle |
| Integration | Blocked | Proposals not applied to staging; direct PostgREST and onboarding tests pending |
| Testing | Partial | Source-level tests added; no database integration tests |
| Security | Blocked | Catalogue RPC registry mismatch, database proposals and broad advisor findings remain |
| Deployment & operations | Blocked | No approved migration, staging validation, rollback rehearsal or production change |

## Explicit release blockers

1. Run all four SQL proposals on staging and test every identity in TESTING.md.
2. Resolve catalogue SECURITY DEFINER platform-root checks against the private registry.
3. Verify the combined item+price RPC cannot bypass the Edge Function release gate.
4. Deploy only the reviewed source versions of recovered Edge Functions after exact-head CI and staging tests.
5. Review all 69 authenticated SECURITY DEFINER findings by function and caller.
6. Verify the anonymous public ad RPC is intentional and bounded; test abuse controls.
7. Review anonymous access warnings and default-deny tables.
8. Enable leaked password protection after the account owner approves the Auth setting change.
9. Verify environment variables before removing browser client defaults.
10. Obtain explicit approval before any Production DDL, Auth setting or Edge Function deployment.

A successful frontend build is not a Production security sign-off.
