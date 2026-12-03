# SECURITY DEFINER search_path hardening — review proposal

**Read-back date:** 2026-12-04  
**Project:** `MANTIQATIX FINAL` / `moyhiluyhjsujhwlyeuu`  
**Production changes:** none.

## Findings

Four currently active `SECURITY DEFINER` functions already enforce the private platform-admin registry through `public.mnty_can_platform_admin()`, and their ACLs are already `anon=false`, `authenticated=true`, `service_role=false`. However, they use a non-empty `search_path`:

| Function | Live `search_path` | anon | authenticated | service_role |
|---|---|---:|---:|---:|
| `admin_create_global_ad` | `public, pg_temp` | denied | allowed | denied |
| `fulfill_digital_page_publish` | `public, pg_temp` | denied | allowed | denied |
| `review_mantigo_captain_application` | `public` | denied | allowed | denied |
| `set_mantigo_financial_config_backend` | `public` | denied | allowed | denied |

## Proposed change

`SECURITY_DEFINER_SEARCH_PATH_HARDENING.sql` is generated from the live Production function definitions. It retains each function body and changes only the function-level search path to the empty path. All application relations and helper calls in the read-back definitions are schema-qualified; PostgreSQL built-ins remain available through the implicit `pg_catalog` lookup.

The proposal also preserves the live ACL contract by revoking `PUBLIC` and `anon`, and granting `authenticated` only. It does not grant `service_role`.

## Validation

Run the static check:

```bash
node --test supabase/proposals/security-definer-search-path-hardening.test.mjs
```

Required runtime staging tests:
1. Registered private-registry platform admin can execute each intended RPC.
2. Tenant OWNER/ADMIN/MANAGER without a private-registry row is denied by the existing helper.
3. anon and service_role remain non-executable.
4. authenticated remains executable.
5. Each live `pg_proc.proconfig` shows `search_path=""` after deployment.
6. Existing business effects and audit rows remain unchanged except for the intended operation itself.

## Release blocker

Production has 328 migration-history entries; the repository contains four local migration SQL files. Do not apply this proposal until remote history is reconciled, a CLI-generated migration is created, and the positive/negative tests pass on an isolated staging branch.

The static regression test also requires every `CREATE OR REPLACE FUNCTION` statement to end with a SQL semicolon before its ACL statements; this catches malformed copy/paste proposals before staging.
