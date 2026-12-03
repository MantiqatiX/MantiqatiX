# Production API Edge Function — Authorization Review

**Review date:** 2026-12-03  
**Project:** `MANTIQATIX FINAL` (`moyhiluyhjsujhwlyeuu`)  
**Target:** deployed Edge Function `api`, active version 19  
**Source SHA-256 reported by Supabase:** `73e3451bd30b219d5e0db01700b020cc4daaec6e87f96fa177a0dd02990b2386`  
**Method:** read-only inspection of deployed function source, membership table schema, and current RLS policy. No production writes or deployments were performed.

## Verified architecture

- The function is deployed ACTIVE with platform `verify_jwt=false`.
- The source does not rely on the gateway JWT switch: it independently requires an `Authorization: Bearer` header, validates the token with `supabaseAdmin.auth.getUser(token)`, and rejects missing, invalid, or anonymous users before serving protected routes.
- The function creates a service-role Supabase client. Therefore its explicit server-side authorization checks are security-critical; table RLS is not a substitute for checks performed before service-role reads/writes.
- The `user_memberships` table has `user_id`, `tenant_id`, `organization_id`, nullable `business_id`, nullable `branch_id`, `role`, `permissions`, and `status`.
- Current `user_memberships` SELECT policy is `memberships_select_self`, restricted to authenticated non-anonymous callers where `auth.uid() = user_id`.

## P0 authorization gaps to resolve before enabling operational use

### 1. Catalog read scope

In `GET /api/v1/catalog`, the function verifies that the requested business exists and is active, then accepts any active membership for the same tenant. It does not require an owner/employee membership whose `business_id` matches the requested business, nor validate that the requested `branchId` belongs to that business and is included in the caller's branch scope.

A customer membership fallback is also present. This may be intentional for customer catalog reads, but it should be a separate explicit customer/public catalog contract with publication and branch-visibility rules, not an alternate branch of the privileged membership check.

### 2. Order creation scope

In `POST /api/v1/orders`, the function similarly accepts any active membership in the tenant or any active `CUSTOMER` membership. The function does not explicitly validate that the supplied branch belongs to the selected business and tenant before calling `create_order_backend`. The RPC must be inspected and tested independently; this review does not certify its behavior.

### 3. Order read scope

In `GET /api/v1/orders/:id`, the query accepts the first active membership in the order tenant. Operational roles are allowed by role name or `ORDER_READ_ALL`, but the shown check does not require membership `business_id` / `branch_id` to match the order. The service-provider path does compare business IDs. Cross-business and cross-branch reads within one tenant therefore need explicit negative tests and a scoped membership predicate.

### 4. Payment intent and cash confirmation scope

Payment-intent creation/read and cash confirmation also select a tenant membership and then authorize based on role or permission. The shown checks do not consistently bind the membership to the order's business and branch. Confirm-cash must be restricted to the correct business/branch and a permitted payment-confirmation capability, not merely a broad role label.

## Required remediation design

1. Create one shared server-side membership resolver that takes the authenticated `user.id`, tenant, business and optional branch, and returns only an ACTIVE membership matching the requested resource scope.
2. Treat platform administrators separately using the existing private platform-admin registry; do not infer platform-wide access from a tenant role string.
3. Keep customer catalog access separate from merchant operations. Customer order creation must verify the selected branch, active provider publication, active items and current prices server-side.
4. Replace broad role allowlists for sensitive actions with explicit permission checks plus business/branch scope. A permission name without resource scope is insufficient.
5. Inspect the exact deployed RPC bodies and grants for `create_order_backend` and `confirm_cash_payment`; do not assume Edge Function checks compensate for an RPC that can be called directly.
6. Add automated tests for: own business/branch success; different business in same tenant denied; different branch denied; different tenant denied; inactive membership denied; revoked membership denied; customer cannot read operational orders; provider cannot read another provider's orders; unauthorized cash confirmation denied; platform admin accepted only through its authoritative registry.
7. Deploy only after exact-source CI, Deno type-check, positive and negative contract tests, and explicit production release approval.

## Release decision

**Status: BLOCKED — do not enable merchant/admin catalog, order, or payment operations through this Edge Function until the scope gaps and direct RPC grants are resolved and verified.**

This is a focused source review, not a penetration test or a full Supabase security certification. No production data, schema, Auth settings, RLS policies, function versions, payment state, wallet, or order records were changed.
