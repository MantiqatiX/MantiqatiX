# Production Readiness

## Status: BLOCKED — draft source changes and review proposals only

No Production database, Auth configuration, RLS policy, trigger, grant, Edge Function, secret, Storage rule or deployment was changed in this cycle.

## Gate assessment

| Area | State | Evidence / blocker |
|---|---|---|
| Architecture | Partial | Business/branch model, ownership trigger and authorization layers inspected |
| Source & dependencies | Partial | Five deployed Edge Functions recovered; exact-head CI pending |
| Database | Partial | Business/branch and tenant-wide RLS proposals plus provider activation-order proposal passed rolled-back DEMO transactions; migration-history reconciliation and remaining proposal tests are pending |
| Backend | Partial | Registry checks patched in four legacy Edge Functions plus branch admin; catalogue RPC and private approval/legal RPC changes remain proposals |
| Frontend | Partial | Existing owner client guard is CI-green; no new UI changes in this cycle |
| Integration | Partial | Provider-onboarding transaction and RLS role matrix passed in rolled-back DEMO transactions; direct PostgREST and browser tests pending |
| Testing | Partial | Source-level tests added; no database integration tests |
| Security | Blocked | Catalogue RPC registry mismatch, wallet owner-type contract, tenant-wide operational RLS and database proposals remain |
| Deployment & operations | Blocked | No approved migration, staging validation, rollback rehearsal or production change |

## Explicit release blockers

1. Reconcile Production (328 migrations) and DEMO (17 migrations), then complete the remaining staging checks for all seven SQL proposals and every identity in TESTING.md.
2. Resolve catalogue SECURITY DEFINER platform-root checks against the private registry.
3. Verify provider onboarding uses the single BUSINESS_OWNER membership with provider permission flags and passes the legal activation gate; confirm no duplicate membership is created.
3. Verify callers and grants for the disabled combined item+price RPC before applying its revoke proposal.
4. Define and test wallet owner-type RLS before wallet accounts/transactions are populated.
5. Deploy only the reviewed source versions of recovered Edge Functions after exact-head CI and staging tests.
6. Review all 69 authenticated SECURITY DEFINER findings by function and caller.
7. Verify the anonymous public ad RPC is intentional and bounded; test abuse controls.
8. Review anonymous access warnings and default-deny tables.
9. Enable leaked password protection after the account owner approves the Auth setting change.
10. Verify environment variables before removing browser client defaults.
11. Obtain explicit approval before any Production DDL, Auth setting or Edge Function deployment.

A successful frontend build is not a Production security sign-off.

12. Scope authenticated commission preview and commission-rule management RPCs to the caller's business; PR #203 covers `preview_commission_backend`, while three authenticated rule-management/preview RPCs remain blocked by legacy SUPER_ADMIN metadata and tenant-only membership checks.
