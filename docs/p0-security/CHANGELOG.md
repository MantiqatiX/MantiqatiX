# Changelog

## 2026-12-04

- Inspected the active `MANTIQATIX FINAL` Supabase project in read-only mode.
- Confirmed RLS is enabled across the inspected public table inventory.
- Identified tenant-only policy predicates on business/branch-sensitive tables.
- Added an additive restrictive RLS SQL review proposal and source-level contract tests.
- Recorded a mismatch between Edge Function private-registry authorization and several exposed catalogue SECURITY DEFINER RPCs that still inspect SUPER_ADMIN membership metadata.
- Recorded Supabase security advisor findings and remaining release gates.
- No Production changes were applied.
