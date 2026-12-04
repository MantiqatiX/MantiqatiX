# P4 — Production Security Review Snapshot
Date: 2026-12-04
Project: `moyhiluyhjsujhwlyeuu` (ACTIVE_HEALTHY, PostgreSQL 17.6)
Repository branch: `p4/platform-admin-console-readonly-20261204-r2`
Scope: read-only inspection only. No production SQL, RLS, Auth, secrets, Edge Function deployment, or data writes were performed.

## 1. P4 authorization RPCs

Inspected the live definitions and effective EXECUTE ACLs for:

- `public.mnty_platform_admin_list_custom_roles()`
- `public.mnty_platform_admin_manage_business(uuid,text,jsonb,text)`

Both are `SECURITY DEFINER`, owned by `postgres`, and set an empty `search_path`. Both explicitly reject a null actor, anonymous JWTs, and actors absent from `private.platform_admins`. Their observed EXECUTE ACL is limited to `authenticated` and `postgres`; no `anon` or `PUBLIC` EXECUTE grant was observed.

### Important scope boundary

The Edge Function applies `PLATFORM_ADMIN_TENANT_ALLOWLIST` before calling the business-management RPC. The RPC itself does not enforce that allowlist; it authorizes a registered platform administrator globally. Therefore, direct authenticated RPC invocation by a registered platform administrator is not constrained by the Edge Function tenant allowlist.

This is a deliberate architecture decision that must be explicitly accepted and documented if root administrators are intended to have global authority. If the allowlist is intended as a hard security boundary rather than an Edge Function scope control, a separately reviewed database-side enforcement change is required. No production change was made.

## 2. Relevant live table/RLS observations

All five inspected tables had both RLS enabled and FORCE ROW LEVEL SECURITY enabled:

- `public.businesses`
- `public.user_memberships`
- `public.business_subscriptions`
- `public.legal_documents`
- `public.audit_logs`

Observed policy shape:

- `user_memberships`: authenticated users can select their own membership rows; no direct membership write policy was observed in the policy listing.
- `business_subscriptions`: active membership tied to the same `business_id` controls owner-side SELECT.
- `legal_documents`: published documents are publicly readable; administrative writes require `private.legal_is_admin(auth.uid())` and a non-anonymous authenticated actor.
- `audit_logs`: SELECT is scoped to active tenant memberships with owner/business-owner/admin/manager roles; INSERT requires an active membership in the same tenant.
- `businesses`: public SELECT is restricted to active showcase businesses; authenticated tenant membership controls normal reads; manager-level tenant membership controls writes.

The schema confirms `user_memberships.id` is varchar/text-compatible, while `business_subscriptions.id` and `businesses.id` are UUIDs. The membership proposal remains proposal-only and is not approved for production application.

## 3. Project-wide Supabase security findings

The live Supabase security issue scan returned these warning groups:

- 1 SECURITY DEFINER function executable by `anon`: `public.get_mnty_targeted_advertisements(...)`.
- 92 findings grouped under anonymous-access policies. These are policy/linter findings, not proof that every listed table exposes sensitive rows; each policy must be reviewed against intended public access.
- Leaked-password protection is disabled in Supabase Auth.
- 69 SECURITY DEFINER functions are executable by `authenticated`. This is a broad inventory requiring per-function authorization review; the count alone does not prove exploitability.

The two P4 RPCs inspected above were not present in the returned affected-function entries for these warning groups. The project-wide findings are separate from the P4 console and should be tracked as release-wide security work, with priority given to the anonymous-callable SECURITY DEFINER function and Auth leaked-password protection.

## 4. Release gates still open

1. Confirm completion of source-verification run `47240028525` on the PR synthetic merge commit `4c8f10c1c25eee77dba798232867446152b54708`. At the time of this snapshot it was still `in_progress`.
2. The GitHub Pages PR build run `47240028666` completed successfully; this is a PR build result, not a production deployment.
3. Decide whether root platform administrators intentionally have global direct-RPC authority beyond the Edge Function tenant allowlist.
4. Complete isolated positive/negative authorization tests for root, non-root, anonymous, tenant allowlist, audited business mutations, and legal-document null-tenant behavior.
5. Review the project-wide Supabase security findings individually; do not mass-revoke function privileges or alter anonymous policies without tracing application dependencies.
6. Keep the membership-management proposal unapplied until it has isolated tests and an approved migration review.
7. Complete browser/mobile E2E, accessibility, rate-limit design, monitoring, and rollback evidence.

## 5. Change safety

This review is evidence only. It does not certify production readiness, authorize deployment, or authorize merging PR #157. No live database or deployment state was changed.
