# P4 Super Admin — Security Review

## Authorization layers

1. Supabase Auth user verification via `auth.getUser(access_token)`.
2. Anonymous identities rejected.
3. Private registry RPC called in the Pages entry point and again on every Edge Function request.
4. Browser role labels, user metadata, caller-supplied actor IDs and membership role labels are not trusted for platform-root authorization.
5. Tenant access is constrained by a server-side allowlist and active tenant lookup.
6. Non-production detection blocks DEV/DEVELOPMENT/TEST/TESTING/QA/UAT/ISOLATION/DEMO/SANDBOX/STAGING/PREVIEW markers, explicit synthetic/demo/test flags, and malformed tenant settings metadata.
7. Business mutations pass through the audited RPC; no direct table mutation is present in the Edge Function.

## Request hardening

- POST-only API with explicit OPTIONS handling.
- Origin allowlist.
- JSON content type required.
- Streaming 8 KiB body limit before JSON parsing.
- Invalid UTF-8 and malformed JSON rejected.
- Page bounds and fixed page size.
- No-store cache policy.
- Explicit projections; no tenant settings are returned in directory rows.
- Error responses use allowlisted public codes.
- Confirmed email/phone only; unconfirmed contact values are omitted.

## Known risks and release blockers

- `PLATFORM_ADMIN_TENANT_ALLOWLIST` is a required server secret and is not yet configured for this new Edge Function.
- The new Edge Function is not deployed; the source is not live enforcement.
- The existing business RPC grants authenticated EXECUTE and has its own global private-registry check. The Edge Function's tenant allowlist constrains this console path, not every direct invocation of that existing RPC. Review direct RPC exposure and the intended platform-root scope before deployment.
- Membership write RPC type does not match the varchar primary key. Membership writes remain disabled.
- Subscription/content/taxonomy/commission write contracts are not verified.
- The legacy `catalog-platform-admin` function uses membership role metadata for authorization and is excluded from this module pending a separate P0 review.

## Production actions

No production configuration, secrets, grants, SQL, Edge Function or records were changed. Deployment and any production mutation require explicit approval.
