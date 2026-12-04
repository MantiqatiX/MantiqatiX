# Business approval registry authorization review

Production's `private.review_business_approval_atomic(uuid, character varying, character varying)` is SECURITY DEFINER, has `search_path=public, pg_temp`, and is executable by `service_role` only. Its current body accepts a tenant membership with role OWNER, ADMIN, or SUPER_ADMIN. The SUPER_ADMIN path is still membership-derived, not private-registry-derived.

The new `business-approval` Edge Function verifies the caller with `auth.getUser()` and passes the verified user UUID to the service-role-only RPC. That server-side call pattern is appropriate, but the live RPC must independently check `private.platform_admins` for platform-root authority. The replacement proposal does so, and allows tenant approval only to an active tenant-wide OWNER/ADMIN membership (business_id and branch_id both NULL). It deliberately removes SUPER_ADMIN membership metadata as root authority.

The proposal also creates the requester's BUSINESS_OWNER membership based on a role-specific check, rather than treating any active membership in the new business as sufficient.

Source-only review proposal; no Production database or Edge Function deployment was performed. Apply only after migration reconciliation and staging tests for registered platform root, tenant-wide owner/admin, business-scoped owner, forged SUPER_ADMIN, anonymous identity, duplicate approval, and approval/rejection atomicity.
