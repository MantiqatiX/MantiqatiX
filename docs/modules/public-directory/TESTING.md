# Public Directory Testing

## Automated coverage present
`src/lib/publicPagesDirectory.test.ts` covers the public payload contract, publication eligibility, contact-consent gating, branch selection, share URL construction, coordinate consent, distance sorting, public price visibility, search corpus construction, token matching, Arabic normalization (including Quranic annotation marks), launch flags and public-text sanitization.

## Latest known CI evidence
An earlier CI attempt reported 20/21 tests passing in this file. The failing assertion expected a contiguous category phrase, while the actual normalized corpus contained a duplicated category token before the phrase. The assertion was corrected to test stable tokens and the remaining phrase independently. That correction is on the active feature branch.

## Not yet verified
- A successful CI run for the latest exact branch head.
- Full TypeScript lint and production Vite build for the latest exact branch head.
- Supabase integration and RLS tests against a live test project.
- Browser E2E, responsive viewport and accessibility checks.
- Real geolocation permission/denial scenarios across supported browsers.

## Acceptance gate
Do not merge based solely on the existence of test files. Require passing source-verification and build workflows on the exact PR head, then review their logs and the final diff.
