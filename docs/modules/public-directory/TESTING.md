# Public Directory Testing

## Automated coverage present
`src/lib/publicPagesDirectory.test.ts` covers the public payload contract, publication eligibility, contact-consent gating, branch selection, share URL construction, coordinate consent, distance sorting, public price visibility, search corpus construction, token matching, Arabic normalization (including Quranic annotation marks), launch flags and public-text sanitization. The directory UI now reuses its already-built normalized search corpus for query matching instead of rebuilding it.

## Previous implementation CI evidence
The same P2 implementation passed on prior feature head `b778a05444e4fd7cc923159e0838ebc8708cdc1b`:
- Source-verification workflow: PASS (run `47275535515`).
- Public directory regression suite: 21/21 passed, 0 failed.
- TypeScript validation (`tsc --noEmit` via `npm run lint`): PASS.
- Production Vite build: PASS.
- GitHub Pages PR workflow build job: PASS (run `47275535509`); configuration, artifact upload and deploy steps were skipped for the pull-request event.
- Build warning: main JavaScript bundle 2,787.67 kB minified / 679.14 kB gzip, above Vite's 500 kB warning threshold.
- Vite also reported `node:crypto` externalized for browser compatibility from `src/utils/masterProductionDirectiveEngine.ts`.

## Replacement PR #214 validation status
- Branch: `feat/p2-public-directory-arabic-search-normalization-20261204-finalsync`.
- Current code head: `d41b702397e047f07440d04d6bea16cd14df3426`.
- Based directly on current `main` commit `615c3755f3616f049df1bd3c999bff49b100b669`; compare reports 0 commits behind.
- Latest exact-code-head source-verification run `47278255180`: queued at last check.
- Latest exact-code-head GitHub Pages PR workflow run `47278255236`: queued at last check.
- The prior implementation CI is useful evidence, but does not replace exact-head CI for PR #214. The current candidate also includes the normalized-corpus reuse refactor and an additional regression test for punctuation, Arabic/Persian digits and empty queries.

## Not yet verified
- Exact-head CI on PR #214 after the latest mainline security changes and search-corpus reuse refactor.
- Supabase integration and RLS tests against a live isolated test project.
- Cross-tenant visibility tests with multiple isolated tenants and anonymous callers.
- Browser E2E, responsive viewport and accessibility checks against the exact final PR head.
- Real geolocation permission/denial scenarios across supported browsers.
- Production bundle performance budget and code-splitting remediation.
- Live production smoke test demonstrating Arabic normalization after merge and deployment.

## Acceptance gate
Require successful source-verification and build workflows on the exact PR #214 head, final human review/approval, and merge before considering the feature integrated. Production deployment remains a separate explicit approval. A successful PR Pages build is not a live deployment.
