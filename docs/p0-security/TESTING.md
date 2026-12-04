# Testing Record

## Completed evidence

- PR #162 exact head `d500eac40698bf841e2f25cda3787da1febd956e`:
  - GitHub Pages build: success.
  - Source verification: success.
  - Owner catalogue mutation guard unit tests: success.
  - TypeScript validation and static build: success.
- Existing source-verification workflow also type-checks the production catalogue Edge Function and runs platform-root, branch-scope, catalogue version-lock and authorization contract tests.
- Production database schema, RLS and advisor inventories were read without changing data or schema.

## Added proposal test

`node --test supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.test.mjs`

This is a source-level contract test. It verifies the helper security mode, grants, restrictive policy coverage, branch/global-row rules, public showcase preservation and proposal-only status.

## Not yet tested

- The new SQL has not been executed against a staging database.
- No cross-business or cross-branch authenticated integration tests have run.
- No direct PostgREST negative/positive test matrix has run.
- No live Edge Function RPC authorization regression test has run for stale SUPER_ADMIN membership cases.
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

Public official-showcase visibility must continue for both anon and authenticated public visitors.
