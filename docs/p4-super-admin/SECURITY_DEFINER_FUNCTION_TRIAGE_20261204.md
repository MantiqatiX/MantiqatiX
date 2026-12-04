# SECURITY DEFINER Function Triage — 2026-12-04

## Scope

Read-only triage of selected live `public` SECURITY DEFINER RPCs flagged by the Supabase security linter. This is a targeted source review, not a complete audit of all 69 authenticated-callable SECURITY DEFINER functions.

No production database, grants, Auth, RLS, data, or function definitions were changed.

## Reviewed contracts

### 1. `create_indrive_request_backend(..., p_user_id, ...)`

Verified:
- EXECUTE: authenticated only (plus postgres); anon cannot execute.
- Requires non-null `auth.uid()`, exact equality with `p_user_id`, and rejects anonymous JWTs.
- Inserts owner identity from the authenticated caller, not from an independently trusted caller value.
- Requires title, details, and idempotency key.
- Existing-request lookup is scoped to the authenticated user and idempotency key.

Preliminary assessment: explicit caller identity binding is present. Continue review for field-length/range limits, idempotency concurrency, and abuse controls before production sign-off.

### 2. `create_order_backend(..., p_customer_id, ...)`

Verified:
- EXECUTE: authenticated only (plus postgres); anon cannot execute.
- Requires `auth.uid()` and exact equality with `p_customer_id`.
- Requires tenant, business, branch, customer details, and a bounded non-empty item array.
- Verifies business/tenant and branch/business consistency and active/published catalog state.
- Uses database catalog/price records and rejects caller-supplied item options because they are not published by the public catalog.
- Checks customer membership and scopes idempotency replay to the same customer/business/branch.

Preliminary assessment: strong caller/customer binding and substantial server-side order validation are present in the inspected definition prefix. Full pricing, stock, and final insert path still require complete review and isolated tests.

### 3. `create_payment_intent_backend(...)`

Verified:
- EXECUTE: authenticated only (plus postgres/service_role); anon cannot execute.
- Requires a non-null, non-anonymous `auth.uid()`.
- Loads and locks the order by ID, then verifies the supplied tenant matches the order tenant.
- Allows the customer to pay their own order; otherwise requires active membership in the order tenant/business.
- A non-customer actor additionally needs a finance/management role.
- Amount and currency are checked against the persisted order totals/currency; a pricing snapshot is required.
- Idempotency replay is checked against order, amount, currency, and pricing hash.

Preliminary assessment: authorization is based on the JWT identity and persisted order context, not a caller-supplied actor ID. Remaining review: provider/payment-method allowlists, numeric edge cases, concurrent idempotency behavior, and payment-provider callback verification in the downstream flow.

### 4. `fulfill_digital_page_publish(p_actor_user_id, ...)`

Verified:
- EXECUTE: authenticated only (plus postgres); anon cannot execute.
- Requires `p_actor_user_id = auth.uid()`.
- Requires `public.mnty_can_platform_admin()`.
- `mnty_can_platform_admin()` delegates to `mnty_is_registered_platform_admin()`.
- `mnty_is_registered_platform_admin()` rejects null/anonymous callers and checks `private.platform_admins.user_id = auth.uid()`; it uses SECURITY DEFINER and an empty search_path.
- Also verifies paid order, allowed fulfillment state, page owner, page type, business scope, and existing page/order linkage.

Preliminary assessment: the privileged publish action is gated by the private platform-admin registry rather than a browser role label or caller-selected membership.

### 5. `adjust_catalog_stock_backend(...)`

Verified:
- EXECUTE: authenticated only (plus postgres); anon cannot execute.
- Requires non-null, non-anonymous `auth.uid()`.
- Validates quantity/cost finite bounds and request/reason fields.
- Checks an active membership matching tenant and role/scope; manager branch scope is constrained.
- Verifies active business, branch/business, warehouse/business/branch, and product/tenant/business/branch relationships.
- Uses an advisory transaction lock and an idempotency reference before applying the stock adjustment.
- The function recognizes a `SUPER_ADMIN` membership with PLATFORM/full_control permission flags; it does not use the private platform-admin registry in the inspected body.

Preliminary assessment: business-scope checks are substantial, but the `SUPER_ADMIN` membership authorization model must be reconciled with the platform's authoritative admin registry and the actual write protections on `user_memberships`. This is a separate authorization model from P4's private registry and should not be silently treated as equivalent.

## Cross-cutting observations

- The reviewed RPCs do not grant EXECUTE to `anon`; the selected functions are callable by authenticated users only.
- Four of the reviewed functions bind caller-supplied identity fields to `auth.uid()` or use `auth.uid()` directly.
- The stock adjustment RPC uses active tenant membership and explicit business/branch checks, but its SUPER_ADMIN path is based on membership permission flags.
- Several functions use `search_path = public` or `public, pg_temp` rather than an empty search_path. Their object references should be fully qualified and the schema CREATE privileges should remain restricted; a future hardening pass should standardize safe search-path configuration where compatible.
- A linter warning means the function is SECURITY DEFINER and callable by authenticated users; it is not, by itself, proof of an exploitable authorization bypass. Function-body authorization and data scope must be reviewed individually.

## Not yet completed

- Full review of all 69 authenticated-callable SECURITY DEFINER functions.
- Full remainder of `create_order_backend` including all pricing, stock, and persistence logic.
- Complete payment provider lifecycle, webhook authentication, settlement and replay tests.
- Isolated positive/negative tests for every reviewed RPC.
- Reconciliation of legacy `SUPER_ADMIN` membership semantics with the private platform-admin registry.
- Search-path and schema CREATE privilege inventory across all 69 functions.
- Production remediation decisions and explicit approval for any changes.

## Release disposition

No reviewed finding here justifies a blanket revoke of authenticated EXECUTE. Continue targeted review by impact, with payment, inventory, user-supplied identity, and platform-admin actions prioritized. Keep all changes read-only until the affected contract is understood and an isolated regression suite is available.
