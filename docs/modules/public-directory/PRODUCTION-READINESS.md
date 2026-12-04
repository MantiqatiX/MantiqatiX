# Public Directory Production Readiness

## Status: NOT APPROVED FOR FINAL PRODUCTION CERTIFICATION

The public directory has a server-backed read-only endpoint and privacy-oriented visibility rules. The Arabic-search change is limited to client-side search normalization, corpus construction and regression tests. The prior implementation passed its public-directory regression suite, TypeScript validation and production build. Replacement PR #214 is based on the latest mainline and includes a small optimization that reuses the normalized search corpus. Its exact-head CI must pass before merge. This does not certify the wider SaaS platform or live Supabase configuration for production.

## Current replacement PR
- [x] Recreated from latest `main` commit `615c3755f3616f049df1bd3c999bff49b100b669`, preserving intervening P0 registry-backed authorization and P5 purchase-order changes.
- [x] PR #214 diff contains only 11 intended P2 files: eight module documentation files and three public-directory implementation/test files.
- [x] Branch is 0 commits behind `main`.
- [ ] Exact-head source-verification and Pages build workflows pass for PR #214.
- [ ] Required human review/approval is recorded and PR #214 is merged.

## Previously verified implementation evidence
On prior feature head `b778a05444e4fd7cc923159e0838ebc8708cdc1b`:
- [x] Public directory regression suite: 21/21.
- [x] TypeScript validation.
- [x] Production Vite build.
- [x] Source-verification workflow (run `47275535515`).
- [x] GitHub Pages PR build job (run `47275535509`); configuration, artifact upload and deploy steps were skipped.
- [ ] Treat these results as prior implementation evidence, not as a substitute for exact-head validation on PR #214.

## Remaining release gates
- [ ] Supabase schema, grants and RLS are reviewed against the deployed project.
- [ ] Cross-tenant and anonymous-public-access integration tests pass against an isolated Supabase test project.
- [ ] Contact consent, revocation and audit-evidence failure paths are verified against the live server implementation.
- [ ] Browser E2E, responsive and accessibility checks pass against the final merged head.
- [ ] Real geolocation permission/denial scenarios are verified across supported browsers.
- [ ] Edge Function secrets, logs, monitoring and rate limiting are verified.
- [ ] Large production JavaScript bundle is measured against an agreed performance budget and remediated if required (prior CI output: 2,787.67 kB minified / 679.14 kB gzip; Vite warning threshold is 500 kB).
- [ ] Investigate Vite's browser-compatibility warning for `node:crypto` imported by `src/utils/masterProductionDirectiveEngine.ts`.
- [ ] Backup/restore and rollback procedures for the wider application are documented and tested.
- [ ] Production deployment is explicitly approved and post-deploy smoke tests pass.

## Deployment boundary
No production deployment, database migration or live data modification is authorized by this module change. PR Pages workflows are build verification only and must not be interpreted as production deployment or certification of the full SaaS platform.
