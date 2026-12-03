# Public GitHub Pages directory release gate

## Current default

The GitHub Pages entry is a read-only public directory client. Pull-request and non-main builds always force both launch flags off and do not receive the Supabase key. On `main`, the deployment workflow performs a live canonical-origin preflight and GET contract check; it enables both flags for that build only when the live check passes. The currently deployed main build has passed that gate and serves the read-only directory. If the live check fails, the workflow fails closed and deploys the readiness page. The page does not import the full application context, demo fixtures, local JSON state, customer data or merchant/admin UI.

## Required prerequisites before activation

1. `public-catalog-directory` was separately deployed to Production as version 25 on 2026-12-02. The deployment preserved `verify_jwt=false` and includes all relative `_shared` dependencies, including the public-text sanitizer. Version 25 is confirmed active by Supabase function metadata and its source was read back.
2. The active source allowlists the canonical Pages origin `https://mantiqatix.github.io`, handles `OPTIONS`, allows `GET, OPTIONS`, and uses the corrected image asset base `/mantiqatiX/`. The post-v25 canonical-origin preflight/GET was captured by GitHub Actions on 2026-12-03 and passed: OPTIONS 200, GET 200, exact canonical CORS origin, and the required read-only response contract.
3. PASS — LIVE GATE (2026-12-03): the production workflow verified OPTIONS 200, GET 200, exact `Access-Control-Allow-Origin: https://mantiqatix.github.io`, and JSON `accessMode: PUBLIC_DIRECTORY_READ_ONLY`. The Edge Function rejects unsupported origins and non-GET requests; its source contract remains covered by CI.
4. Inspect the response for the expected publication boundaries: customer-owned businesses require `catalog_public_enabled=true`; products require explicit `catalog_public.is_available=true`; prices require `catalog_public.show_price=true` plus a current active price; contact information requires both `public_contact_enabled=true` and `public_contact_consent_audit_verified=true`. Platform-owned showcase cards follow their separate source flag. Version 25 strips phone-like values, email addresses, direct URLs and contact-labelled lines from public names/descriptions, item descriptions, category/unit labels; only dedicated contact fields can carry approved contact data.
5. Add the Supabase **anon/publishable** key as the GitHub Actions secret `VITE_SUPABASE_ANON_KEY`. The workflow exposes it to a build only when the event is not a pull request and the ref is `main`. The request sends the key only in the `apikey` header. Never use `SUPABASE_SERVICE_ROLE_KEY` or any privileged key in a Pages build.
6. PASS — ACTIVATED (2026-12-03): the live gate wrote both build outputs as `true` and the main Pages deployment succeeded. The workflow controls the build flags; no service-role key or privileged credential is included in the frontend. To return to the readiness page, make the live gate fail or set either build flag to `false` in the controlled release workflow and rerun it.

## Read-only Production data snapshot (2026-12-02)

An aggregate-only query found 10 active published business records with active provider profiles and branches. The selected-branch view contained 47 active/available catalog items and 12 current visible-price items across one business. No business currently has both the public-contact opt-in flag and its verified consent audit, so phone, WhatsApp, address and map links should not appear. These counts are not consent to publish and may change.

## Runtime behavior

- The browser calls only the public `GET /functions/v1/public-catalog-directory` endpoint with the anon key. Cookies are omitted and no mutation method is exposed.
- The Production Edge Function currently runs version 25. Its source was read back after deployment and confirmed to apply `sanitizePublicText` to activity bio/provider descriptions and item names/descriptions. This is server-side data minimization, not a replacement for consent flags.
- The client applies a second validation pass before rendering. Unpublished/inactive businesses, unavailable items, hidden/invalid prices and unconsented contact details are omitted. The Edge Function prefilters price status/effective dates and returns only the approved public price fields; the client validates that exact minimal response.
- The page renders 20 activities initially and expands by 20 using the existing response, whose server result is bounded to 100 businesses.
- A network, CORS, missing-key or response-contract error displays an unavailable state. It never falls back to seed/demo data.
- The feature flag is only a presentation/release switch. It is not an authorization control; the Edge Function remains the source of truth for public visibility.

## Explicit non-goals

This release does not enable merchant sign-in, administration, catalog writes, bookings, orders, payments, wallets, commissions, messages or notifications. The separately authorized read-only `public-catalog-directory` Edge Function deployment (v25) changes only response sanitization and the previously tracked canonical-origin/image-base fixes; it does not change Production database rows, Auth, RLS, Storage buckets, payment settings or customer/business records.

## Verification

Pull requests run the workflow/secret-boundary guard, pure response-mapping tests, TypeScript validation, static Pages build and fixture/secret-reference checks. These checks do not prove that the active Production Edge Function has the new CORS allowlist or that its live data is correct; the browser-origin smoke test above remains a separate release gate.


## Status update — 2026-12-02, post-deployment

- `PASS — DEPLOYED`: Supabase Production `public-catalog-directory` is active at v25 (`verify_jwt=false` retained). The deployed source was read back and confirms server-side sanitization is applied to activity bio/provider descriptions and product/service names/descriptions. All required local modules were included in the deployment.
- `PASS — UNIT TESTS`: 3 isolated Node tests passed for Egyptian mobile numbers, spaced numbers, Arabic digits, emails, WhatsApp URLs, and retention of short measurements/year values. Full repository CI, Deno check and Pages build are not implied by this isolated test.
- `NOT VERIFIED — LIVE CORS`: no post-v25 browser-origin GET/OPTIONS response headers have been captured yet. The environment executing this review could not resolve the Supabase host for a direct curl, so no HTTP header claim is made.
- `BLOCKED — PAGE ACTIVATION`: keep `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED` and `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED` false until live CORS/GET test, exact-head CI and human page acceptance pass.
- `NOT VERIFIED — CI`: At the time of this status update, GitHub returned no Actions runs or commit-status checks for PR #27.


## Follow-up hardening — 2026-12-02, v25

- `PASS — DEPLOYED`: Production function `public-catalog-directory` is active at version 25 (`verify_jwt=false` retained). Read-back confirms the international formatted-number rule is included in the deployed sanitizer.
- `PASS — LOCAL REGRESSION`: 3 isolated Node tests pass against the v25 sanitizer source: contact-channel line/email/Egyptian mobile removal; spaced and Arabic-digit phone removal while preserving 250 g, 2 L and a four-digit year; international phone numbers with spaces, dots, parentheses or hyphens.
- `PASS — TEST IMPORT FIX`: corrected the test import to `../../supabase/functions/...` because the test resides in `src/lib`.
- `NOT VERIFIED`: no post-v25 browser-origin GET/OPTIONS or CORS response headers have been captured; no post-deployment GET invocation appears in the currently available function logs.
- `NOT VERIFIED`: no GitHub Actions run or commit status was returned for PR #27 at the time of this status update. Exact-head Deno check, all 11 repository tests, TypeScript and Pages build remain unverified.
- `BLOCKED`: leave both directory activation variables false; PR #27 remains draft and unmerged.

- `PASS — LOCAL CORS LOGIC`: 3/3 isolated Node checks passed for canonical-origin allowlisting, non-reflection of an untrusted origin, and preflight allowance of `apikey`. This tests the local response-header logic only; live HTTP/browser CORS remains NOT VERIFIED.

## 2026-12-02 — Exact-head CI verification follow-up (20:00 UTC)
- `PASS — PR #27 HEAD`: commit `60c1612f10e9c1425b57fe9474bba715cad3d2b0` has successful GitHub Actions runs: source verification #203 (`46940244629`) and Pages workflow #127 (`46940244624`).
- `PASS — 11/11 directory tests`: all publication, consent, price, read-only response, CORS gate, host-validation and text-sanitizer tests passed.
- `PASS — source verification`: Pages release/secret guard, source-safety checks, public-directory path verification, Deno Edge Function type-check, TypeScript validation and production frontend build all completed successfully.
- `PASS — Pages PR build`: case-normalization checks (8 cases), TypeScript, static Pages build and public-bundle checks passed. PR build log confirms both launch flags were `false` and the anon key was empty; artifact upload and deploy were correctly skipped for the `pull_request` event.
- Supabase Production project remains `ACTIVE_HEALTHY`; `public-catalog-directory` is active at version 25 (`verify_jwt=false`). Read-back confirms the canonical CORS origin and `/mantiqatiX/` asset base in deployed source.
- Live origin GET/OPTIONS HTTP headers still have not been captured. The container could not resolve the Supabase hostname, and no invocation of this function appeared in `function_edge_logs` during 18:00–20:00 UTC on 2026-12-02.
- Keep both launch variables false and PR #27 unmerged until a browser-origin GET returns HTTP 200 with `accessMode: PUBLIC_DIRECTORY_READ_ONLY` and the exact canonical `Access-Control-Allow-Origin` header. The PR's CI status is now PASS; only the live/browser release gate remains for this directory work.

## Production activation and incremental delivery — 2026-12-03

- PASS — LIVE DIRECTORY: main deployment run https://github.com/MantiqatiX/mantiqatiX/actions/runs/47172124248 passed the live OPTIONS/GET gate and deployed the read-only public directory. The verified response contained 10 active published businesses, 47 public items, 12 explicitly public current prices, and 0 contact profiles with both public opt-in and verified consent audit.
- PASS — PHONE VALIDATION: PR #91 corrected formatted/Arabic-digit public contact phone validation and was merged/deployed in run https://github.com/MantiqatiX/mantiqatiX/actions/runs/47172318763.
- PASS — CATALOG SEARCH: PR #92 added published product/service names, descriptions, units, and types to the public directory search index; deployed successfully in run https://github.com/MantiqatiX/mantiqatiX/actions/runs/47172671406.
- PASS — ACTIVITY SHARING: PR #93 added direct share links and query-based activity expansion; deployed successfully in run https://github.com/MantiqatiX/mantiqatiX/actions/runs/47173200476.
- Public contacts remain hidden until both consent flags are true. This release is read-only: it does not enable catalog writes, owner authentication, orders, payments, wallets, or administration.