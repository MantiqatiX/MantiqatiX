# Testing Record

## Completed evidence

- PR #162 exact head `d500eac40698bf841e2f25cda3787da1febd956e`:
  - GitHub Pages build: success.
  - Source verification: success.
  - Owner catalogue mutation guard unit tests: success.
  - TypeScript validation and static build: success.
- Existing source-verification workflow type-checks the current catalogue Edge Function and runs platform-root, branch-scope, catalogue version-lock and authorization contract tests.
- Production database schema, RLS, trigger, function and advisor inventories were read without changing data or schema.

## Added proposal tests

```sh
node --test supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.test.mjs
node --test supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.test.mjs
```

These are source-level contract tests only. They do not prove database policy behavior.

## Not yet tested

- Neither SQL proposal has been executed against a staging database.
- No cross-business or cross-branch authenticated integration tests have run.
- No direct PostgREST negative/positive test matrix has run.
- No staging registration test has proved pending businesses remain unowned until approval.
- No staging provider-onboarding test has proved provider owner receives BUSINESS_OWNER membership without a fixed-account membership.
- No live RPC regression test has run for stale SUPER_ADMIN membership cases.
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
2. Provider onboarding: provider `owner_user_id` receives BUSINESS_OWNER membership in the same transaction.
3. Active business with no explicit owner and no provider owner: transaction fails closed.
4. Existing active owner membership: trigger leaves it unchanged.

Public official-showcase visibility must continue for anon and authenticated public visitors.
