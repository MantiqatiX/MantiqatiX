# Public Directory Security Review

## Current controls observed in the implementation
- Public data is served through a dedicated read-only Supabase Edge Function.
- The service-role credential is read only in the Edge Function runtime, not in the browser module.
- The endpoint restricts request methods and applies an origin allowlist.
- Response fields are explicitly selected and sanitized rather than returning complete tenant/business records.
- Test/isolation tenants are excluded by endpoint logic.
- Public contacts require explicit consent plus verified audit evidence.
- Price exposure requires explicit catalog visibility and current valid pricing.
- Client payload mapping rejects responses outside the read-only contract.
- The UI does not replace endpoint failures with demo/local seed records.

## Limits of this review
This code review is not a live penetration test, RLS audit, secret scan, dependency audit or tenant-isolation certification. Those checks must be performed against the current exact commit and the configured Supabase project before production sign-off.

## Required next checks
1. Verify Edge Function secrets are configured only in Supabase server-side secrets.
2. Inspect effective grants and RLS policies for every queried table and any RPC invoked by the function.
3. Test cross-tenant visibility with at least two isolated test tenants and a non-owner anonymous caller.
4. Test contact-consent revocation and audit-evidence failure paths.
5. Run dependency and secret scanning in CI.
6. Confirm rate limiting/abuse controls and operational alerting for public endpoint traffic.
