# P1 — Business deactivation auth-context repair (2026-12-04)

## Confirmed Production mismatch

- Production `business-deactivate` v4 verifies the bearer token using an admin client, then invokes `public.deactivate_business(uuid,text)` through that same service-role client.
- The Production RPC has no EXECUTE grant for `service_role`, `authenticated`, or `anon`.
- The RPC body requires `auth.uid()`; the Edge Function does not forward the caller's Authorization header into the RPC request. The route is therefore nonfunctional in its current form.
- The live helper `public.mnty_can_platform_admin()` is SECURITY DEFINER, uses an empty search_path, and delegates to the registered platform-admin predicate. It is available to authenticated callers.

## Candidate changes

- Use an anon-key Supabase client with the verified user's bearer token for the RPC call.
- Preserve the server-side auth.uid check and replace the legacy `is_platform_admin()` check with registry-backed `mnty_can_platform_admin()`.
- Restrict EXECUTE to `authenticated`; explicitly revoke PUBLIC, anon, and service_role.
- Validate UUID/reason bounds and allow only the canonical Pages origin plus local development origins.

## Validation boundary

- Static contract tests are included in `P1_BUSINESS_DEACTIVATE_AUTH_CONTEXT.test.mjs`.
- No PostgreSQL execution or user-role end-to-end test is claimed.
- SQL is a proposal only; no Production or DEMO settings, grants, business status, or data were changed.
- Keep this PR Draft until the RPC is tested in isolated PostgreSQL and the deactivation flow is accepted by product owners.
