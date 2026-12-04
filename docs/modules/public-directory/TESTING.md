# Public Directory Testing

## Automated coverage present
`src/lib/publicPagesDirectory.test.ts` covers the public payload contract, publication eligibility, contact-consent gating, branch selection, share URL construction, coordinate consent, distance sorting, public price visibility, search corpus construction, token matching, Arabic normalization (including Quranic annotation marks), launch flags and public-text sanitization.

## Latest post-synchronization exact-head CI evidence — 2026-12-04
- PR #163 post-sync head: `4d73bfbac595ac8fef7029b5132a51a83befe021`.
- Source-verification workflow: PASS (run `47274896785`).
- Public directory regression suite: 21/21 passed, 0 failed. The workflow executed `node --import tsx --test src/lib/publicPagesDirectory.test.ts`; coverage includes Arabic spelling variants, diacritics, tatweel, Arabic/Persian digits, Persian Kaf, branch search and order-independent token matching.
- TypeScript validation (`tsc --noEmit` via `npm run lint`): PASS.
- Production Vite build: PASS.
- GitHub Pages build workflow: PASS (run `47274896794`). The Pages configuration, artifact upload and deploy steps were skipped for this pull-request event; this is not a production deployment and does not publish the unmerged feature branch.
- Build warning remains: main JavaScript bundle is 2,787.67 kB minified / 679.14 kB gzip, above Vite's 500 kB warning threshold. Build success does not resolve this performance concern.
- A Vite warning also reports `node:crypto` externalized for browser compatibility from `src/utils/masterProductionDirectiveEngine.ts`; investigate its browser-runtime impact separately.

## Not yet verified
- Supabase integration and RLS tests against a live isolated test project.
- Cross-tenant visibility tests with multiple isolated tenants and anonymous callers.
- Browser E2E, responsive viewport and accessibility checks against this exact Arabic-search PR head. A separate browser-acceptance PR is not evidence that this exact head was browser-tested.
- Real geolocation permission/denial scenarios across supported browsers.
- Production bundle performance budget and code-splitting remediation.
- Live production smoke test that specifically demonstrates the Arabic-normalization change after it is merged and deployed.

## Acceptance gate
The post-sync source-verification, public-directory regression suite, TypeScript check and production build have passed on the exact recorded head. Still require final human review/approval and merge before considering the feature integrated. Production deployment remains a separate explicit approval. Do not interpret a successful PR Pages build as a live deployment.

## Mainline synchronization — 2026-12-04
The feature branch was synchronized with current `main` commit `fa02325092c731844d6fbc689067a1a16853f053` using a non-destructive two-parent merge commit `c09d5a273e31324c4c96e8fa57b6e8653dc6e3f3`. The P2 change set remains limited to the public-directory implementation/tests and its module documentation; unrelated mainline MantiGO security-proposal changes were preserved. Post-sync exact-head CI completed successfully as recorded above.
