# Production Edge Function Source Drift — 2026-12-04

Project: `moyhiluyhjsujhwlyeuu`
Source: read-only Supabase active Edge Function metadata and file contents compared with GitHub `main`.

## Coverage

Supabase reports 45 active Edge Functions.

The P6 source-recovery branch archives 42 exact deployed function snapshots in `supabase/recovered-production-functions/` (61 files), including the recovered active `catalog-admin` v34 and `ai-studio-assist` v1 versions. Three remaining active functions are byte-for-byte identical to tracked source:
- `api` v20 → `supabase/functions/api/index.ts`
- `business-branch-admin` v8 → `supabase/functions/business-branch-admin/index.ts`
- `public-catalog-directory` v26 → `supabase/functions/public-catalog-directory/index.ts`

This yields source coverage for all 45 active function slugs. The archive is non-deployable and must remain separate from `supabase/functions/`.

## Tracked-source drift

Two active functions were already present in the repository but did not match their active Production source:

| Function | Active Production version | Difference | Security assessment |
|---|---:|---|---|
| `catalog-admin` | 34 | Live source differs from tracked candidate in image/category logic and authorization implementation details. Both inspected versions use registry-backed platform-root proof (`mnty_can_platform_admin` in v34; `mnty_platform_admin_list_custom_roles` in the tracked candidate). | Source drift; no role-only root bypass was found in the active v34 path. Keep the exact v34 snapshot archived and test the candidate's additional scope filters before promotion. |
| `ai-studio-assist` | 1 | Live source imports `isPlatformRootMembership` and authorizes using active `SUPER_ADMIN` membership with NULL business/branch plus `permissions.scope=PLATFORM` and `full_control=true`. The tracked candidate instead calls the registry-gated `mnty_platform_admin_list_custom_roles` RPC. | **High-priority latent authorization mismatch.** The active Production function does not use the private platform-admin registry, while the tracked candidate does. The current Production snapshot has one active SUPER_ADMIN/PLATFORM/full_control user and that user is registered, so no current non-registry eligible account was identified. Do not treat the source candidate as deployed; stage and deploy the registry-backed candidate only after tests and approval. |

## Evidence and limitations

- `api` v20, `business-branch-admin` v8 and `public-catalog-directory` v26 were exact string matches between live Supabase source and tracked GitHub source.
- `catalog-admin` v34 and `ai-studio-assist` v1 were exported to the recovered archive with their complete live file sets and `ezbr_sha256` metadata.
- This review did not deploy any Edge Function or change Auth, RLS, SQL, secrets, or data.
- The comparison is a source snapshot, not a runtime penetration test.

## Release requirements

1. Keep the 42-function archive immutable and non-deployable; preserve its manifest/hash integrity test.
2. Review the AI Studio registry-only candidate and add a negative test proving a non-registry global SUPER_ADMIN membership is denied.
3. Confirm catalog-admin tenant/isolation filters against the live v34 behavior before promoting the tracked candidate.
4. Verify all 45 active functions remain represented by either an exact recovered snapshot or exact tracked source after every deployment.
5. Record the deployed version and bundle hash after each approved deployment.
