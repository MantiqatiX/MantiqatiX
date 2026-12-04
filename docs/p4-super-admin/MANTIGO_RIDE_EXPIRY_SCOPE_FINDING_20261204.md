# MantiGO Ride RPC Scope Finding — 2026-12-04

## Finding: tenant membership can authorize a platform-wide ride expiry operation

**Severity assessment: High — authorization-scope mismatch requiring isolated reproduction and remediation review.**

### Affected function

`public.expire_stale_mantigo_rides_backend(p_admin_user_id uuid, p_age_minutes integer)`

Live database inspection verified:
- `SECURITY DEFINER`, owner `postgres`.
- `search_path = public`.
- EXECUTE is available to `authenticated`; `anon` cannot execute.
- Caller identity is bound: `p_admin_user_id` must equal `auth.uid()`.
- The function then checks for any ACTIVE row in `public.user_memberships` for that user with a role in:
  `ADMIN, SUPER_ADMIN, OWNER, BUSINESS_OWNER, MANAGER, OPERATIONS, OPERATIONS_MANAGER`.
- That membership check does not bind to a platform-level registry, a tenant, a business, or a branch.
- The function accepts no tenant/business/branch scope parameter.
- It loops over all stale `public.mantigo_rides` in OPEN/OPEN_FOR_BIDS status and changes each qualifying row to EXPIRED.
- It writes platform-tenant audit rows for the affected rides.
- `p_age_minutes` is bounded to 1..10080.

The active membership role inventory also confirms the live table currently contains active BUSINESS_OWNER, MANAGER, OWNER, and ADMIN memberships, among other roles. No user identifiers were retrieved for this inventory.

### Why this is a scope mismatch

Binding `p_admin_user_id` to `auth.uid()` prevents caller impersonation, but does not establish platform-wide authority. A user with an ordinary tenant/business role accepted by the membership predicate may satisfy the authorization check, while the function's write loop operates globally across MantiGO rides.

The code does not check `private.platform_admins` or call `mnty_is_registered_platform_admin()`. This differs from the P4 platform-admin registry authorization contract.

### Recommended remediation path

Do not change Production directly.

1. Reproduce in an isolated Supabase branch with:
   - authenticated user with only BUSINESS_OWNER membership;
   - authenticated user with only MANAGER membership;
   - registered platform administrator;
   - non-member authenticated user;
   - anonymous caller.
2. Confirm whether business-level members can invoke the RPC and whether the global ride set changes.
3. If this operation is intended to be platform-wide, replace the broad tenant-role predicate with the private platform-admin registry guard (and retain the explicit actor-to-`auth.uid()` check).
4. If it is intended to be tenant/business-scoped, redesign the function to accept a validated scope and filter every selected/updated ride to that same scope; audit each affected record with the actual tenant/scope.
5. Add positive and negative authorization tests, cross-tenant non-interference tests, and idempotent/concurrency tests.
6. Review all callers before rollout. Any grant or function-body change requires a reviewed migration and explicit Production approval.

### Related observations from the same triage

- `create_mantigo_ride_backend_v2` binds `p_user_id` to `auth.uid()` and validates coordinate ranges, but paired-coordinate and full input-length constraints deserve further review.
- `create_mantigo_bid_backend` binds `p_user_id` to `auth.uid()` and requires an active, verified, available captain profile. However, bid `captain_name` and `captain_phone` are populated from caller-supplied parameters rather than the verified profile fields. Prefer profile-derived identity/contact values or validate exact equality to prevent identity/contact spoofing.

### Status

- Read-only source inspection: completed.
- Exploitability: not dynamically reproduced; isolated environment test required.
- Production change: none.
- Release gate: keep the MantiGO operations RPCs blocked from production sign-off until scope authorization is corrected or formally proven safe.
