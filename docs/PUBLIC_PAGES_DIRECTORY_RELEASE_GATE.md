# Public GitHub Pages directory release gate

## Current default

The GitHub Pages entry is a read-only public directory client, but it is **disabled by default**. Pull-request and non-main builds always force both launch flags off and do not receive the Supabase key. Only non-PR builds on `main` may receive the publishable key, and only when the repository variables opt in. With either launch flag off, visitors see the existing Arabic readiness page. The page does not import the full application context, demo fixtures, local JSON state, customer data or merchant/admin UI.

## Required prerequisites before activation

1. Review and deploy the tracked `supabase/functions/public-catalog-directory` source as a separate, authorized Production Edge Function release. The currently recorded Production function version is 22; tracking a newer source file in Git does not deploy it.
2. Confirm the deployed function CORS allowlist includes exactly the canonical Pages origin `https://mantiqatix.github.io`. The active Production function currently has only the prior `islamnagy2022-eng.github.io` origin and an old image asset base; do not activate the page before resolving both.
3. From a browser served at `https://mantiqatix.github.io/mantiqatiX/`, perform a GET smoke test. Require HTTP 200, `Access-Control-Allow-Origin: https://mantiqatix.github.io`, and JSON `accessMode: PUBLIC_DIRECTORY_READ_ONLY`. Confirm that unsupported origins and non-GET requests are rejected.
4. Inspect the response for the expected publication boundaries: customer-owned businesses require `catalog_public_enabled=true`; products require explicit `catalog_public.is_available=true`; prices require `catalog_public.show_price=true` plus a current active price; contact information requires both `public_contact_enabled=true` and `public_contact_consent_audit_verified=true`. Platform-owned showcase cards follow their separate source flag.
5. Add the Supabase **anon/publishable** key as the GitHub Actions secret `VITE_SUPABASE_ANON_KEY`. The workflow exposes it to a build only when the event is not a pull request and the ref is `main`. The request sends the key only in the `apikey` header. Never use `SUPABASE_SERVICE_ROLE_KEY` or any privileged key in a Pages build.
6. Only after the above checks pass, set BOTH GitHub Actions repository variables `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED` and `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED` to the exact text `true`, then run the Pages workflow or push the approved release commit. The application requires both flags; either flag being absent or false keeps the readiness page closed. To return immediately to the readiness page, set either variable to `false` and rerun the workflow.

## Read-only Production data snapshot (2026-12-02)

An aggregate-only query found 10 active published business records with active provider profiles and branches. The selected-branch view contained 47 active/available catalog items and 12 current visible-price items across one business. No business currently has both the public-contact opt-in flag and its verified consent audit, so phone, WhatsApp, address and map links should not appear. These counts are not consent to publish and may change.

## Runtime behavior

- The browser calls only the public `GET /functions/v1/public-catalog-directory` endpoint with the anon key. Cookies are omitted and no mutation method is exposed.
- The client applies a second validation pass before rendering. Unpublished/inactive businesses, unavailable items, hidden/invalid prices and unconsented contact details are omitted. The Edge Function prefilters price status/effective dates and returns only the approved public price fields; the client validates that exact minimal response.
- The page renders 20 activities initially and expands by 20 using the existing response, whose server result is bounded to 100 businesses.
- A network, CORS, missing-key or response-contract error displays an unavailable state. It never falls back to seed/demo data.
- The feature flag is only a presentation/release switch. It is not an authorization control; the Edge Function remains the source of truth for public visibility.

## Explicit non-goals

This release does not enable merchant sign-in, administration, catalog writes, bookings, orders, payments, wallets, commissions, messages or notifications. It does not alter Production database rows, Auth, RLS, Storage, Edge Functions, payment settings or customer/business records unless a separate Production deployment is independently reviewed and authorized.

## Verification

Pull requests run the workflow/secret-boundary guard, pure response-mapping tests, TypeScript validation, static Pages build and fixture/secret-reference checks. These checks do not prove that the active Production Edge Function has the new CORS allowlist or that its live data is correct; the browser-origin smoke test above remains a separate release gate.
