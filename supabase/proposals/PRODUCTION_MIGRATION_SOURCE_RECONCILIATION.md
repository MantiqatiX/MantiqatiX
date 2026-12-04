# Production migration source reconciliation — P0 release blocker

**Status:** Open. Read-only audit only. No database changes have been made.

## Evidence captured on 2026-12-04

- Supabase Production migration history contains **328 applied migration records**.
- The latest applied versions are:
  - `20261203035112` — `require_explicit_order_module_write_permission`
  - `20261203035132` — `restrict_customer_order_cancellation_to_pending`
  - `20261203040253` — `harden_authenticated_order_rpc_public_catalog_guards`
  - `20261203195838` — `platform_admin_registry_boolean_guard`
  - `20261203195847` — `platform_admin_helper_registry_only`
- The repository's `supabase/migrations/` directory currently contains only three timestamped migration files plus `20261110_mantiqatix_master_production_schema.sql`.
- The 8-digit `20261110` file is not a 14-digit Supabase migration version and is not present in the Production migration history.
- That file describes a different legacy schema: for example, `businesses.id` is TEXT and the file does not define the current matrimony tables or the current private platform-admin registry. It is not a valid reconstruction baseline for the current Production project.
- The production migration `20261028112112` (`auto_assign_unowned_businesses_to_catalog_owner`) is present in Production history, but its expected source file is not present in the repository directory.

## Deployed Edge Function source gap

A separate read-only inventory found **45 deployed Production Edge Functions** but only **6 exact matching function directories** in the repository (the `demo-public-catalog` directory is not deployed in Production). **39 deployed functions have no matching top-level source directory** in the current repository tree.

This includes important live functions such as `catalog-platform-admin`, `business-register`, and `business-approval`. The first two currently use tenant membership metadata as a platform-root fallback, while the repository's `catalog-admin` already uses the private registry-backed `mnty_can_platform_admin()` helper. This source/deployment gap has a separate remediation proposal to synchronize and harden those three onboarding/admin functions; it does not deploy them.


### Source synchronization work now opened

The following Draft PRs recover seven additional live function sources and add security/authorization corrections without deploying them:
- #189: `catalog-platform-admin`, `business-register`, `business-approval`
- #190: `financial-journal`
- #191: `settlement-create`
- #192: `paymob-webhook`
- #193: `payment-intent`

If all seven source directories are merged, the initial 39-function gap would reduce to 32 remaining deployed functions without matching top-level source directories. This does not replace the need for full version/hash/import-map reconciliation.

The release source-of-truth recovery must cover both database migrations and Edge Functions: record each deployed function's version/hash, recover its exact source and import map, compare it with the repository, and gate future deployment on a reviewed source-to-deployed hash match.

### Critical Edge Function source recovery progress (PR-only, not yet merged)

The initial inventory found 6 exact live-function source directories in the default branch. Separate Draft proposals now synchronize 8 critical deployed functions:
- PR #189: `catalog-platform-admin`, `business-register`, `business-approval`.
- PR #196: `paymob-webhook`, `mantigo-payment-intent`.
- PR #199: `financial-journal`, `settlement-create`, `post-financial-journal`.

These are proposed source recoveries only. They do not deploy the functions. If all eight are accepted and merged after review, the remaining source gap would still be 31 of the 45 deployed functions. The inventory must be rerun against the merged default branch before claiming parity.

## Impact

A clean environment cannot be assumed to reproduce the current Production schema and behavior from the checked-in migration directory. The absence of migration source also blocks safe review of historical DDL, rollback dependencies, trigger introduction/removal, and schema provenance.

This is a **release blocker**, not a cosmetic repository issue. Do not create replacement migrations with guessed contents or fabricate historical migration versions.

## Required recovery sequence

1. Recover the missing migration source files from the authoritative original repository, release artifacts, or trusted backups.
2. Verify each recovered file against its deployed version and ordering; retain original version/name pairs.
3. Reconcile the complete 328-version history against the recovered source tree and identify intentionally squashed/archived migrations explicitly.
4. Reconstruct a clean disposable database from the recovered migration chain and compare its schema, functions, policies, grants, triggers, extensions, and storage policies with Production.
5. Only after parity is demonstrated, establish a canonical baseline for future clean installs. Keep the historical chain and baseline provenance documented.
6. Add CI that fails when an applied Production migration has no corresponding source or documented archival disposition.

## Safety boundary

- This document performs no SQL writes and changes no Supabase settings.
- Do not apply the legacy `20261110` schema file to current Production or use it as a new-project baseline.
- Do not apply any pending security proposal until migration provenance and rollback dependencies are reconciled.
- Production/DEMO remain unchanged.
