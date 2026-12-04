# Public Directory Testing

## Automated coverage present
`src/lib/publicPagesDirectory.test.ts` covers the public payload contract, publication eligibility, contact-consent gating, branch selection, share URL construction, coordinate consent, distance sorting, public price visibility, search corpus construction, token matching, Arabic normalization (including Quranic annotation marks), launch flags and public-text sanitization.

## Latest exact-head CI evidence — 2026-12-04
- PR #163 head: `59c76dc699c02c1630b2455be3efa60b0ea9abb1`.
- Source-verification workflow: PASS.
- Public directory unit/regression suite: 21/21 passed, 0 failed. This includes normalized Arabic spelling variants, diacritics, tatweel, Arabic/Persian digits, Persian Kaf, branch search and order-independent token matching.
- TypeScript validation (`tsc --noEmit`): PASS.
- Production Vite build: PASS.
- The build reports an existing large JavaScript chunk warning: approximately 2.79 MB minified / 679 KB gzip. Build success does not resolve this performance concern.
- PR #163 build job and source-verification job passed on the exact head. The deploy job was skipped as expected for a pull request; no production deployment was performed.

## Not yet verified
- Supabase integration and RLS tests against a live isolated test project.
- Cross-tenant visibility tests with multiple isolated tenants and anonymous callers.
- Browser E2E, responsive viewport and accessibility checks against this exact Arabic-search PR head. A separate browser-acceptance PR is not evidence that this exact head was browser-tested.
- Real geolocation permission/denial scenarios across supported browsers.
- Production bundle performance budget and code-splitting remediation.
- Live production smoke test that specifically demonstrates the Arabic-normalization change after it is merged and deployed.

## Acceptance gate
Do not merge based solely on the existence of test files. Require passing source-verification and build workflows on the exact PR head, review the final diff and current merge base, and obtain the required human approval. Production deployment remains a separate explicit approval.

## Mainline synchronization — 2026-12-04
The feature branch was synchronized with current `main` commit `fa02325092c731844d6fbc689067a1a16853f053` using a non-destructive two-parent merge commit `c09d5a273e31324c4c96e8fa57b6e8653dc6e3f3`. The P2 change set remains limited to the 11 documented module files; unrelated mainline MantiGO security-proposal changes were preserved. CI must be rechecked on the post-sync PR head before merge.
