# Production migration source reconciliation — 2026-12-04

## Read-only Production evidence

The Production Supabase migration ledger contains these exact applied versions:

| Remote version | Remote migration name | Previously tracked local filename |
|---|---|---|
| `20261203195838` | `platform_admin_registry_boolean_guard` | `20261203153000_platform_admin_registry_boolean_guard.sql` |
| `20261203195847` | `platform_admin_helper_registry_only` | `20261203195000_platform_admin_helper_registry_only.sql` |

The two previously tracked files had the same function bodies as Production readback, but their local version prefixes did not match the remote applied versions. A future `supabase db push` could therefore interpret the old filenames as pending migrations and attempt to reapply them.

Read-only function-definition comparison confirmed:
- `mnty_is_registered_platform_admin()` body matches the first source file byte-for-byte after extracting the `$function$` body.
- `mnty_can_platform_admin()` body matches the second source file byte-for-byte after extracting the `$function$` body.
- Both live functions use an empty `search_path`.
- Both live functions are executable by `authenticated` and `postgres`, not `anon` or `PUBLIC`.

## Change in this PR

- Rename the local source files to the exact remote version IDs.
- Update the dependency comment in the helper migration to reference the exact remote registry migration filename.
- Remove the two mismatched local version identifiers.
- Add a regression test that rejects reintroducing the mismatched filenames.

**No SQL body, grant, RLS policy, schema object, or Production data is changed by this PR.** It only aligns source filenames with already-applied remote migration IDs. It does not run `db push`, apply a migration, or alter the remote migration ledger.

## Remaining migration-history gap

Production has 328 migration entries. The repository still does not contain the complete source history. Four recent order-permission migration entries are present in Production but their intermediate SQL source cannot be reconstructed exactly from the final schema alone. Do not invent their intermediate bodies or replay a partial migration set. Recover the exact source from the original deployment artifact or a complete database migration archive before declaring the history reconciled.
