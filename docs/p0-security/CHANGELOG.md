# Changelog

## 2026-12-04

- Inspected the active `MANTIQATIX FINAL` Supabase project in read-only mode.
- Confirmed RLS is enabled across the inspected public table inventory.
- Identified tenant-only policy predicates across business/branch-sensitive tables; verified 10 businesses share one tenant.
- Added restrictive RLS scope proposals for business, branch, catalogue, warehouse, stock, inventory, business credit and wallet reads.
- Inspected the deferred business owner trigger, the BEFORE legal activation trigger and both business registration paths.
- Identified and documented the provider-onboarding trigger-order defect: active business insertion occurs before owner membership and is rejected by the BEFORE legal gate.
- Added a provider activation-order proposal using one canonical BUSINESS_OWNER membership with provider capability permissions, avoiding the stricter DEMO null-safe membership uniqueness constraint.
- Added UI display mapping so a provider-capable BUSINESS_OWNER workspace is labeled as both business owner and service provider without synthesizing authorization.
- Added a proposal to remove fixed-account owner assignment, preserve pending registration, and derive provider ownership from provider profile data.
- Recovered five deployed Edge Function source snapshots missing from Git.
- Updated catalog platform admin, business registration, approval listing, branch admin and legal CMS source to use private-registry platform-root authority.
- Added proposals for business approval, legal CMS authorization, the legacy platform-admin helper and provider-onboarding activation order.
- Consolidated catalogue SECURITY DEFINER RPC and disabled combined item+price ACL hardening into canonical PR #169; removed the duplicate SQL/test from PR #167.
- Recorded shared `mnty_can` and `mnty_active_membership` permission helper hardening in PR #170.
- Identified tenant-wide wallet policies and restricted proposed wallet reads to tenant-wide financial roles pending owner-type mapping.
- Corrected a source-contract test assertion and added wallet and combined RPC ACL regression coverage.
- Added CI type-checks and source contract tests for the recovered Edge Functions and proposals.
- Recorded remaining catalogue RPC registry mismatches and Supabase advisor findings.
- No Production changes were applied.
