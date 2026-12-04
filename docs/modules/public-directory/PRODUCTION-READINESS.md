# Public Directory Production Readiness

## Status: NOT APPROVED FOR PRODUCTION

The public directory already has a server-backed read-only endpoint and privacy-oriented visibility rules. The current Arabic-search change is limited to client-side search and filtering. However, the module is not certified for production release by this change alone.

## Release gates
- [ ] Source-verification workflow passes on exact PR head.
- [ ] Production build workflow passes on exact PR head.
- [ ] Final PR diff and merge base are reviewed.
- [ ] Supabase schema, grants and RLS are reviewed against the deployed project.
- [ ] Cross-tenant and anonymous-public-access integration tests pass.
- [ ] Contact consent and revocation paths are verified.
- [ ] Browser E2E, responsive and accessibility checks pass.
- [ ] Edge Function secrets, logs, monitoring and rate limiting are verified.
- [ ] Backup/restore and rollback procedures for the wider application are documented and tested.
- [ ] Production deployment is explicitly approved.

## Deployment boundary
No production deployment, database migration or live data modification is authorized by this module change. GitHub Pages preview/build workflows must not be interpreted as approval to release the full SaaS platform.
