# Testing Record

## Completed evidence

- PR #162 exact head `d500eac40698bf841e2f25cda3787da1febd956e`:
  - GitHub Pages build: success.
  - Source verification: success.
  - Owner catalogue mutation guard unit tests: success.
  - TypeScript validation and static build: success.
- Production database schema, RLS, trigger, function and advisor inventories were read without changing data or schema.
- The P0 business/branch RLS and tenant-wide table scope proposals compiled together inside a DEMO transaction and were rolled back. A live role-scope assertion matrix passed for branch-scoped MANAGER read/write on its assigned branch, denial of cross-branch and business-wide rows, STAFF read-only behavior, tenant-wide ADMIN access, and anonymous-claim denial. The same transaction created the namespaced policies across the targeted tables and rolled back all DDL/data changes.
- The P0 owner/provider activation proposal exposed two additional integration constraints during DEMO testing: the BEFORE legal gate must see the owner before activation, and DEMO's null-safe membership index requires one canonical membership row. The provider RPC proposal was revised to create one canonical BUSINESS_OWNER membership with provider permission flags. Its end-to-end DEMO transaction test now passes: the business is created INACTIVE, the provider profile and owner membership are created, the legal activation trigger allows ACTIVE only after the owner exists, both requests are approved, and the deferred owner trigger preserves the explicit owner. The entire transaction was rolled back; no test records remain.
- Five deployed Edge Function source snapshots were recovered into the repository; registry checks were added to four functions, and the existing branch-admin function was updated.

## Added source-level tests

```sh
node --test supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.test.mjs
node --test supabase/proposals/P0_TENANT_WIDE_TABLE_BUSINESS_SCOPE_HARDENING.test.mjs
node --test supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.test.mjs
node --test supabase/proposals/P0_BUSINESS_APPROVAL_REGISTRY_AUTH_HARDENING.test.mjs
node --test supabase/proposals/P0_LEGAL_CMS_REGISTRY_AUTH_HARDENING.test.mjs
node --test supabase/proposals/P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.test.mjs
node --test supabase/proposals/P0_PROVIDER_ONBOARDING_ACTIVATION_ORDER.test.mjs
node --test supabase/proposals/P0_CATALOG_DISABLED_RPC_ACL_HARDENING.test.mjs
node --test supabase/functions/platform-admin-registry-contract.test.mjs
node --test supabase/functions/business-branch-admin/authorization.test.mjs
```

These tests verify source contracts only; they do not prove database policy behavior.

## CI additions

Source verification type-checks the recovered `catalog-platform-admin`, `business-register`, `approval-list`, `business-approval` and `legal-cms` Edge Functions, and runs all seven SQL proposal tests plus the platform-admin registry contract tests. Existing branch-admin tests validate registry RPC result handling instead of membership-derived platform root.

## Not yet tested

- GitHub Actions run `47240758258` failed during `deno check` for `approval-list` because Deno did not auto-install the `npm:openai@^4.52.5` dependency referenced by Supabase Edge Runtime type declarations; this was a tooling-resolution failure, not a TypeScript diagnostic in the function. The workflow now uses `deno check --node-modules-dir=auto --no-lock` for all Deno checks. Exact-head verification runs for the latest commits are queued; no green result is claimed yet.
- No SQL proposal has been persistently applied to a staging database; the DEMO SQL checks used explicit BEGIN/ROLLBACK transactions.
- No live PostgREST browser/API end-to-end test has run.
- No cross-tenant production-like data matrix exists in DEMO; its current fixture has one business and one branch.
- No direct PostgREST negative/positive test matrix has run.
- No staging registration test has proved pending businesses remain unowned until approval.
- No staging provider-onboarding test has proved provider owner receives BUSINESS_OWNER membership without a fixed-account membership.
- No live RPC regression test has run for stale SUPER_ADMIN membership cases.
- No legal CMS publish/update/suspend staging test has run.
- No wallet owner-type integration test has run.
- No anonymous/public directory browser regression has run against the proposed policies.

## Required staging matrix

| Identity | Expected business access | Expected branch access |
|---|---|---|
| Registered platform admin | All approved production tenant/business scopes | All branches |
| Tenant-wide OWNER | Businesses in its tenant | All branches in tenant |
| Business OWNER/ADMIN | Assigned business | All branches in assigned business |
| Business MANAGER with branch | Assigned business | Assigned branch only |
| Branch EMPLOYEE | Assigned business | Assigned branch only; read-only where module policy says so |
| Finance membership | Assigned business financial scope only | Assigned branch if branch-scoped |
| Unrelated tenant user | Denied | Denied |
| Anonymous Auth user | Denied for owner/admin data | Denied |

Business-flow tests:
1. Pending `business-register`: no temporary fixed-account owner; requester becomes BUSINESS_OWNER only after approval.
2. Provider onboarding: business is inserted INACTIVE; provider profile and a single BUSINESS_OWNER membership with provider permissions are created; legal activation succeeds only after the owner exists. The deferred owner trigger preserves the explicit membership.
3. Active business with no explicit owner and no provider owner: transaction fails closed.
4. Existing active owner membership: trigger leaves it unchanged.
5. Business-scoped OWNER/ADMIN cannot list or approve tenant-wide requests.
6. Registered platform admin can list/approve through private registry.
7. Generic tenant ADMIN cannot create or publish global legal documents.
8. Branch-scoped finance cannot read business-level credit accounts or periods.
9. Wallet CUSTOMER/MERCHANT/PARTNER/SYSTEM ownership rules must be specified and tested before wallet data is created.

Public official-showcase visibility must continue for anon and authenticated public visitors.
