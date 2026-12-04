# Public Directory Production Readiness

## Status: NOT APPROVED FOR FINAL PRODUCTION CERTIFICATION

The public directory already has a server-backed read-only endpoint and privacy-oriented visibility rules. The current Arabic-search change is limited to client-side search and filtering. Exact-head source verification, the directory regression suite and the production build have passed, but this does not certify the whole directory or the wider SaaS platform for production.

## Release gates

- [x] Source-verification workflow passes on exact PR #163 head `59c76dc699c02c1630b2455be3efa60b0ea9abb1`.
- [x] Production Vite build and TypeScript validation pass on the exact PR #163 head.
- [x] Public directory regression tests pass on the exact PR #163 head (21/21).
- [ ] Final PR diff and current merge base are reviewed after synchronization with latest `main`.
- [ ] Required human review/approval is recorded and PR #163 is merged.
- [ ] Supabase schema, grants and RLS are reviewed against the deployed project.
- [ ] Cross-tenant and anonymous-public-access integration tests pass.
- [ ] Contact consent, revocation and audit-evidence failure paths are verified.
- [ ] Browser E2E, responsive and accessibility checks pass against the final merged head.
- [ ] Real geolocation permission/denial scenarios are verified across supported browsers.
- [ ] Edge Function secrets, logs, monitoring and rate limiting are verified.
- [ ] Large production JavaScript bundle is measured against an agreed performance budget and remediated if required (current CI build warning: about 2.79 MB minified / 679 KB gzip).
- [ ] Backup/restore and rollback procedures for the wider application are documented and tested.
- [ ] Production deployment is explicitly approved and post-deploy smoke tests pass.

## Deployment boundary
No production deployment, database migration or live data modification is authorized by this module change. The latest GitHub Pages deployment on `main` does not include the unmerged Arabic-search branch. GitHub Pages preview/build workflows must not be interpreted as approval to release the full SaaS platform.
