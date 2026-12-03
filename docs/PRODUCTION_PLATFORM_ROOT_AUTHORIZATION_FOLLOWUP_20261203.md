# Production platform-admin authorization follow-up — 2026-12-03

## Read-only findings

The active Production project is `MANTIQATIX FINAL`.

The current database definition of `public.mnty_can_platform_admin()` is:

```sql
select public.mnty_can('admin', null, null, null)
```

The generic `mnty_can` helper evaluates every active membership returned by `mnty_active_membership(NULL,NULL,NULL)`. Its role fallback grants the `admin` permission to `OWNER` and `ADMIN` memberships without restricting those fallback cases to the global platform scope.

This means a future business- or branch-scoped `OWNER` / `ADMIN` membership could satisfy a predicate that its callers use as a platform-root check. The active implementation does not query `private.platform_admins`, despite platform-root comments in callers.

The following active Production database functions call `public.mnty_can_platform_admin()`:

| Function | Security mode | anon EXECUTE | authenticated EXECUTE |
|---|---|---:|---:|
| `admin_create_global_ad` | SECURITY DEFINER | false | true |
| `fulfill_digital_page_publish` | SECURITY DEFINER | false | true |
| `review_mantigo_captain_application` | SECURITY DEFINER | false | true |
| `set_mantigo_financial_config_backend` | SECURITY DEFINER | false | true |

The separate `catalog-admin` Edge Function also depended on that generic RPC until repository PR #67 replaced its platform bypass with an explicit active `SUPER_ADMIN` membership check. PR #67 is merged and deployed to GitHub Pages; that does not update the live Supabase Edge Function.

## Proposed central database correction

The preferred central contract is to make `mnty_can_platform_admin()` check the private registry directly, using the authenticated caller identity. This preserves one stable function signature for existing SQL callers while removing generic tenant/business permission fallbacks from platform-root authority.

Proposed migration SQL (review proposal only; not applied):

```sql
CREATE OR REPLACE FUNCTION public.mnty_can_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    auth.uid() IS NOT NULL
    AND NOT coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
    AND EXISTS (
      SELECT 1
      FROM private.platform_admins pa
      WHERE pa.user_id = auth.uid()
    );
$function$;

REVOKE ALL ON FUNCTION public.mnty_can_platform_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mnty_can_platform_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.mnty_can_platform_admin() TO authenticated;
```

The empty search path requires fully qualified schema references. The function reads only the private registry row for `auth.uid()`; it does not trust caller-supplied user IDs, business IDs, role names in request bodies, or editable user metadata.

## Migration-history reconciliation blocker

A read-only check on 2026-12-03 found **326 migration-history entries** in the linked Production project, while the repository currently tracks only **2** SQL files under `supabase/migrations/`. These are different counts (remote applied-history rows versus locally tracked files); they do not establish which migration SQL definitions are recoverable or whether the local chain matches Production.

Do not create a guessed timestamped migration file, do not use `migration repair` to force history to match, and do not run `db push` until this mismatch has been reconciled.

The current Supabase CLI documentation provides this workflow:

1. Install and authenticate the Supabase CLI, then link the project with `supabase link --project-ref moyhiluyhjsujhwlyeuu`.
2. Run `supabase migration fetch` to fetch migration files from the remote migration history table.
3. Run `supabase migration list` to compare timestamped local migration files with remote applied history. Supabase compares timestamps; resolve every mismatch from evidence, not by mass-marking rows as applied.
4. Inspect every recovered file for completeness, secrets, personal data, ordering, and whether the SQL actually represents the current remote schema. The official CLI reference also documents `supabase db pull`, which uses a local Docker/Postgres diff and can create a current-schema migration; do not use it as an automatic substitute for reconstructing the existing 326-file history.
5. Only after the recovered history is understood, create a new migration with `supabase migration new <descriptive_name>`, test it on an isolated staging project, and inspect `supabase db push --dry-run` output.
6. Apply to Production only after a separate reviewed release, with a backup/rollback plan and a positive plus negative authorization test.

Official references:
- [Fetch migration files from history table](https://supabase.com/docs/reference/cli/supabase-migration-fetch)
- [List local and remote migrations](https://supabase.com/docs/reference/cli/supabase-migration-list)
- [Push migrations and preview with --dry-run](https://supabase.com/docs/reference/cli/supabase-db-push)
- [Local development workflow and db pull caveats](https://supabase.com/docs/guides/local-development/cli-workflows)

## Required verification before production deployment

1. Generate the migration using the installed Supabase CLI workflow once the CLI is available in the working environment; do not invent a migration timestamp or apply an untracked SQL change.
2. Test in an isolated staging project: the private-registry platform administrator returns true; ordinary OWNER, BUSINESS_OWNER, ADMIN, MANAGER, employee, customer, inactive, and anonymous identities return false.
3. Verify `anon` cannot execute the function and `authenticated` can; verify nested calls from the four SECURITY DEFINER callers still work for the registered platform administrator.
4. Review Supabase Security Advisors and inspect the affected function grants after the migration.
5. Apply only after the migration is committed and reviewed, then verify the exact deployed function definition and test both positive and negative caller cases.

## Current deployment boundary

- No Production SQL, schema, RLS, Auth, registry row, function grant, or Edge Function was changed as part of this audit.
- The Production `mnty_can_platform_admin()` remains on its existing generic `mnty_can('admin', NULL, NULL, NULL)` implementation.
- The catalog Edge Function source hardening in PR #67 is a separate mitigation and does not close the remaining SQL caller paths.
- Supabase CLI is not installed in the current working environment; network package installation was unavailable. The proposed SQL therefore remains a review artifact, not a generated migration or an applied change.
