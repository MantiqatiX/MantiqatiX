# Additional MantiGO / InDrive RPC Security Findings — 2026-12-04

## Scope

Read-only inspection of live Production function definitions, ownership, SECURITY DEFINER status, search_path, and EXECUTE grants. No production changes were made.

Functions inspected:
- `accept_mantigo_bid_backend`
- `admin_create_global_ad`
- `confirm_mantigo_cash_payment_backend`
- `create_indrive_bid_backend`
- `create_medical_appointment_backend`
- `get_mantigo_admin_dashboard_backend`

## Finding 1 — MantiGO dashboard exposes platform-wide financial aggregates to broad tenant roles

**Severity: High — authorization scope mismatch; dynamic exploitability not yet reproduced.**

Function:
`public.get_mantigo_admin_dashboard_backend(p_admin_user_id uuid)`

Verified:
- SECURITY DEFINER, owner postgres, `search_path=public`.
- EXECUTE granted to authenticated; anon cannot execute.
- Caller ID is correctly bound to `auth.uid()`.
- Authorization accepts any ACTIVE membership with role in:
  `ADMIN, SUPER_ADMIN, OWNER, BUSINESS_OWNER, MANAGER, OPERATIONS, OPERATIONS_MANAGER`.
- No tenant/business/branch parameter or scope filter is applied to the dashboard queries.
- Aggregates are calculated over all `public.mantigo_rides` and all `public.mantigo_financial_ledger` rows.
- Returned aggregates include total rides and status counts, gross revenue, commissions, captain earnings, paid totals, and unsettled amounts.

Risk:
A user with an ordinary business or manager membership may satisfy the role predicate while receiving platform-wide operational and financial aggregates. Caller identity binding prevents impersonation but does not establish platform-wide authority.

Recommended disposition:
- If this is a platform-wide dashboard, require the authoritative private platform-admin registry (e.g. `mnty_is_registered_platform_admin()`) rather than broad tenant membership roles.
- If intended for business operators, require a business/tenant scope parameter and apply that exact scope to every ride and ledger aggregate.
- Add tests proving that a business manager cannot read another tenant's metrics or platform totals.

## Finding 2 — MantiGO ride expiry has the same authorization-scope mismatch

Function:
`public.expire_stale_mantigo_rides_backend(p_admin_user_id uuid, p_age_minutes integer)`

The role check accepts ordinary tenant roles, while the operation expires stale rides globally and writes platform audit records. See `MANTIGO_RIDE_EXPIRY_SCOPE_FINDING_20261204.md`.

Severity: High — same mismatch pattern; isolated reproduction required.

## Finding 3 — InDrive bid identity fields are caller-controlled

Function:
`public.create_indrive_bid_backend(...)`

Verified:
- SECURITY DEFINER, authenticated EXECUTE only; anon cannot execute.
- Requires `p_user_id = auth.uid()`, and rejects anonymous callers.
- Loads and locks the target request, prevents the owner from bidding on their own request, and checks request state.
- However, `provider_name` and `provider_type` are inserted from caller-supplied parameters.
- No active provider profile, verified provider status, or authoritative provider type lookup is present in the inspected function.

Risk:
An authenticated user may submit a bid with misleading provider display identity/type. This is not account impersonation (provider_user_id is still the JWT user), but it can misrepresent provider credentials to the customer.

Recommended disposition:
- Derive provider display name and type from a verified active provider profile.
- Reject bid creation if no valid profile exists for the caller.
- Add tests for missing, inactive, unverified, and mismatched provider profiles.

## Reviewed function — Global ad creation

Function:
`public.admin_create_global_ad(...)`

Positive finding:
- SECURITY DEFINER and authenticated EXECUTE only.
- Calls `public.mnty_can_platform_admin()` before insert.
- The helper chain checks the private platform-admin registry, rejects anonymous callers, and binds the registry lookup to `auth.uid()`.
- Requires title and creative URL.

Remaining hardening:
- Validate creative/target URL schemes and allowed hosts.
- Validate start/end ordering and reasonable schedule bounds.
- Consider audit logging for create/update/disable actions.
- Consider a publication approval workflow rather than immediately inserting as ACTIVE + APPROVED if this RPC is reachable outside a trusted admin console.

## Reviewed function — MantiGO bid acceptance

Function:
`public.accept_mantigo_bid_backend(p_user_id, p_ride_id, p_bid_id)`

Positive findings:
- Binds `p_user_id` to `auth.uid()`.
- Locks the ride row.
- Verifies the caller is the ride customer.
- Verifies ride status is eligible before accepting.
- Rejects other offered bids and accepts the selected bid in the same transaction.
- Calls the fare-locking function and records an audit event.

Remaining tests:
- Concurrent acceptance of two bids.
- Bid must belong to the same ride and still be OFFERED at the moment of acceptance.
- Fare lock must be idempotent and consistent under retries.
- Customer must not be able to accept after a terminal ride transition.

## Reviewed function — Cash payment confirmation

Function:
`public.confirm_mantigo_cash_payment_backend(p_user_id, p_ride_id)`

Positive findings:
- Binds actor to `auth.uid()`.
- Locks the financial ledger row.
- Requires the caller to be the ledger customer.
- Enforces payment state transition from REQUIRED to CASH_CONFIRMED and returns an idempotent result for already-confirmed states.
- Calculates commission/net from persisted gross amount and configured rate, and writes an audit record.

Business risk requiring product decision:
- The customer-side RPC itself marks cash as confirmed and settlement as READY. This is a customer assertion, not independent evidence that the captain received cash.
- Confirm whether the intended cash model is customer attestation, captain confirmation, or dual confirmation. For settlement readiness, dual confirmation or an explicit dispute/hold state is safer.
- Add tests for duplicate calls, concurrent confirmation, cancellation/failed rides, and conflicting captain/customer confirmation.

## Reviewed function — Medical appointment creation

Function:
`public.create_medical_appointment_backend(...)`

Positive findings:
- Binds patient ID to `auth.uid()`.
- Requires an active provider profile and derives tenant from the provider's business.
- Requires active membership in the provider tenant.
- Checks provider slot availability before insert.

Remaining concerns:
- An active membership of any role appears sufficient; verify whether patient booking should require a customer/patient eligibility rule rather than any tenant membership.
- Slot availability check followed by insert may race unless a database uniqueness/exclusion constraint or serialized slot lock exists.
- Validate timestamp is future and within booking policy; validate reason length and appointment ID format.
- Add concurrent same-slot booking tests.

## Priority order

1. Correct the two MantiGO global-scope operations: dashboard and stale ride expiry.
2. Require verified provider profile identity for InDrive bids.
3. Decide cash confirmation evidence model before treating cash ledger rows as settlement-ready.
4. Add concurrency-safe slot booking for medical appointments.
5. Harden global ad URL/scheduling validation and audit events.

## Release status

- Live source inspection: completed for the functions listed.
- Dynamic authorization tests: not run; isolated environment required.
- Production modifications: none.
- These findings are release gates until the authorization and business rules are confirmed and tested.
