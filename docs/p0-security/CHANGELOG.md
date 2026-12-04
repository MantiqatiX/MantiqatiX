# Changelog

## 2026-12-04

- Inspected the active `MANTIQATIX FINAL` Supabase project in read-only mode.
- Confirmed RLS is enabled across the inspected public table inventory.
- Identified tenant-only policy predicates across business/branch-sensitive tables; verified 10 businesses share one tenant.
- Added an additive restrictive RLS scope proposal and source-level contract tests.
- Inspected the deferred business owner trigger and both business registration paths.
- Added a proposal to remove fixed-account owner assignment, preserve pending registration, and derive provider ownership from provider profile data.
- Recorded catalogue RPC and legacy Edge Function platform-root registry mismatches.
- Recorded Supabase security advisor findings and remaining release gates.
- No Production changes were applied.
