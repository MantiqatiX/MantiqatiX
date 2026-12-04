# Changelog

## 2026-12-04

- Inspected the active `MANTIQATIX FINAL` Supabase project in read-only mode.
- Confirmed RLS is enabled across the inspected public table inventory.
- Identified tenant-only policy predicates across business/branch-sensitive tables; verified 10 businesses share one tenant.
- Added restrictive RLS scope proposals for business, branch, catalogue, warehouse, stock, inventory and business credit data.
- Inspected the deferred business owner trigger and both business registration paths.
- Added a proposal to remove fixed-account owner assignment, preserve pending registration, and derive provider ownership from provider profile data.
- Recovered five deployed Edge Function source snapshots missing from Git.
- Updated catalog platform admin, business registration, approval listing, branch admin and legal CMS source to use private-registry platform-root authority.
- Added proposals for business approval, legal CMS authorization and the legacy platform-admin helper.
- Identified tenant-wide wallet policies and blocked wallet data creation pending owner-type scope definition.
- Added CI type-checks and source contract tests for the recovered Edge Functions and proposals.
- Recorded remaining catalogue RPC registry mismatches and Supabase advisor findings.
- No Production changes were applied.
