# New-production-code Integration Map — 2026-12-04

## Scope and immutable baselines

This map records a source-first comparison between:

- Application: `MantiqatiX/mantiqatiX`, `main` at `9545aed734a3eb55f09543684721167218f2a37c`.
- Reuse library: `MantiqatiX/New-production-code`, `main` at `c796c0b3c3d2fe70c0aead73d67bb53af9e15f12`.

The reuse library explicitly describes `templates/mantiqatix-core/` as a quarantined, MantiqatiX-specific reference import, not a general starter. It also says its imported files require target-schema, environment, test and deployment review. No production resources were changed during this comparison.

## File-level decisions

| Capability | Reuse-library reference | Current application source | Decision |
|---|---|---|---|
| Browser Supabase client | `templates/mantiqatix-core/src/lib/supabaseClient.ts`, blob `90d1ea82e22209523d32fc6705da465a6a85a1b0` | `src/lib/supabaseClient.ts`, blob `e0e2f5f4db1b2408c9f9f8635bef99ebcb650848` | The reference client is environment-only and rejects invalid URL schemes. The app client still has official URL/publishable-key fallbacks. Do not replace until the GitHub Pages and Preview build environments are verified to provide the required Vite variables; preserve the public-only key boundary and never add service-role credentials to browser code. |
| Catalog administration Edge Function | `templates/mantiqatix-core/supabase/functions/catalog-admin/index.ts`, blob `37fe981bb81a719df3b096167302ef37a06d61ad` | `supabase/functions/catalog-admin/index.ts`, blob `c86aa605305f399eceaf776f9ab04660afb2fd23` | Keep the application version. Its source imports the current `_shared/platform-root.mjs` authorization helper, which is absent from the reference import shown. Do not downgrade the current authorization path to the older snapshot. |
| Public catalog directory Edge Function | `templates/mantiqatix-core/supabase/functions/public-catalog-directory/index.ts`, blob `d7374fdd5c1dc73be303253b36d5739866333ab4` | `supabase/functions/public-catalog-directory/index.ts`, blob `f2f0c2723577b4cf18ea9125faf649689e0507dc` | Keep the application version. It includes current public-branch selection and public-text filtering helpers not present in the reference imports. Do not replace the current directory projection with the older one. |
| Membership and platform-admin client contracts | Described by the reference README; no same-path source file was confirmed in the inspected reference paths | `src/lib/supabaseMemberships.ts` blob `c127c6a624f276a33e247ead0151aba0ba78a730`; `src/lib/platformAdminAuth.ts` blob `26252f653468b22e3741375077df1e68eda2d46e` | Retain the current application contracts. The current platform-admin helper documents the deployed `mnty_platform_admin_list_custom_roles()` RPC and only accepts a successful array result. Do not substitute the reference README's differently named `mnty_can_platform_admin` contract without a verified schema/RPC match. |

## Reuse rules

1. Preserve `New-production-code` and its `external-vendor/` snapshots unchanged.
2. Import only a specific capability when its source is newer or demonstrably safer and its contract matches the application.
3. Keep application-specific schema, membership, tenant, branch and platform-admin contracts authoritative.
4. Never deploy a copied Edge Function or apply a copied migration solely because it exists in the reuse library.
5. Keep all Auth, RLS, GRANT, SECURITY DEFINER, payment and production-data changes behind separate reviewed proposals and exact-head tests.

## Verified current release evidence

- Application `main` latest observed commit: `9545aed734a3eb55f09543684721167218f2a37c`.
- GitHub Pages workflow run `47223129223` completed successfully. Its build job passed dependency installation, public-directory/privacy checks, source-safety checks, membership/profile/employee helper tests, TypeScript, static build, public-bundle fixture exclusion and SEO metadata checks. The deploy job passed canonical URL/404 smoke checks and deployed asset verification.
- This is evidence for the public static Pages release only. It does not certify the legacy Express runtime, authenticated owner/admin workflows, all Production Edge Functions, payments, mobile, backup/restore or full transactional production operation.
- The current `server.ts` deliberately blocks `NODE_ENV=production` with `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` until the Supabase-authoritative runtime migration and route authorization verification are complete. This fail-closed block must not be removed as a workaround.

## Next engineering gates

1. Finish exact-head review and verification of the open source-inventory PR that tracks all 45 active Production Edge Functions, including immutable snapshots for known deployed/source drift.
2. Complete the P0 audit of each authenticated and privileged route/function against the live membership, tenant, branch and platform-admin contracts.
3. Verify build-time Supabase environment injection before adopting the environment-only browser client.
4. Complete read-only public-directory browser acceptance, then authenticated DEMO/owner acceptance in isolated environments.
5. Reconcile the Production migration ledger before proposing any database changes; no staging branch and incomplete migration provenance remain hard blockers.
6. Keep the transactional Production runtime blocked until backend migration, RLS/authorization tests, payments and operational recovery gates are independently verified.

## Evidence links

- [Application main commit](https://github.com/MantiqatiX/mantiqatiX/commit/9545aed734a3eb55f09543684721167218f2a37c)
- [Reuse-library main commit](https://github.com/MantiqatiX/New-production-code/commit/c796c0b3c3d2fe70c0aead73d67bb53af9e15f12)
- [Reuse-library MantiqatiX core README](https://github.com/MantiqatiX/New-production-code/blob/main/templates/mantiqatix-core/README.md)
- [Application Supabase client](https://github.com/MantiqatiX/mantiqatiX/blob/main/src/lib/supabaseClient.ts)
- [Application catalog-admin function](https://github.com/MantiqatiX/mantiqatiX/blob/main/supabase/functions/catalog-admin/index.ts)
- [Application public directory function](https://github.com/MantiqatiX/mantiqatiX/blob/main/supabase/functions/public-catalog-directory/index.ts)
- [Application GitHub Pages workflow run](https://github.com/MantiqatiX/mantiqatiX/actions/runs/47223129223)
