# MantiGO confirmed-user RPC hardening — review proposal

**Environment evidence:** Production `MANTIQATIX FINAL`, PostgreSQL 17.6.1, read-only recheck on 2026-12-04.
**Status:** Source-only proposal. Not a migration and not applied to Production or DEMO.

## Finding

Fifteen user-facing MantiGO SECURITY DEFINER RPCs are executable by `authenticated` in Production and bind their supplied actor to `auth.uid()`, but their current function bodies do not explicitly require the JWT claim `is_anonymous = false`. Supabase anonymous Auth sessions also operate with the `authenticated` database role and have a user UUID, so `auth.uid()` equality alone is not a confirmed-account boundary.

The targeted functions cover ride creation, bidding, acceptance, cash-payment confirmation, captain earnings, ride listing, fare locking, matching, captain presence, trip status, rating and captain application submission.

The same read-only audit found a separate runtime defect in `get_mantigo_captain_earnings_backend`: it references `mantigo_financial_ledger.amount` and `captain_amount`, but the live table has `gross_amount` and `captain_net_amount`. The proposal therefore includes an explicit corrected definition using the live ledger columns while adding the confirmed-user guard.

A read-only Production count currently reports zero anonymous user rows. This is not proof that anonymous sign-in is disabled and does not remove the need for an explicit server-side guard.

## Proposed implementation

`MANTIGO_CONFIRMED_USER_RPC_HARDENING.sql` defines a private `SECURITY INVOKER` assertion that rejects missing identity or any JWT whose `is_anonymous` claim is not exactly `false`. It then retrieves each exact function definition, verifies that it is an authenticated-callable PL/pgSQL SECURITY DEFINER function, verifies its owner and actor binding, and injects the assertion at the start of the existing body.

The approach is designed to preserve each RPC signature, owner, ACL, business logic, payment checks, idempotency, and transaction boundaries. It leaves the existing function-level search_path unchanged; search_path hardening is a separate review item.

## Scope

1. `create_mantigo_ride_backend`
2. `create_mantigo_ride_backend_v2`
3. `create_mantigo_bid_backend`
4. `accept_mantigo_bid_backend`
5. `confirm_mantigo_cash_payment_backend`
6. `get_mantigo_captain_earnings_backend`
7. `list_mantigo_captain_rides_backend`
8. `list_mantigo_customer_rides_backend`
9. `list_open_mantigo_rides_backend`
10. `lock_mantigo_fare_backend`
11. `match_mantigo_ride_backend`
12. `mantigo_rate_ride`
13. `update_mantigo_captain_presence_backend`
14. `update_mantigo_trip_status_backend`
15. `submit_mantigo_captain_application`

Administrative MantiGO functions already call the registry-backed `mnty_can_platform_admin()` through the merged PR #180 proposal; they are not duplicated here.

## Environment parity blocker

The current DEMO project has these 15 function signatures but does not grant `authenticated` EXECUTE on them, while Production does. DEMO is therefore not an adequate runtime authorization test environment for this proposal. A Production-equivalent isolated staging clone with the same function ACLs is required.

## Required staging tests

- Confirmed customer can create a ride and cannot impersonate another actor.
- Anonymous customer is rejected before any ride write.
- Confirmed verified/available captain can bid; anonymous captain is rejected.
- Customer acceptance and cash confirmation require a confirmed identity and preserve current ownership/state checks.
- Captain earnings and ride lists are not accessible to anonymous sessions.
- Anonymous cannot update captain location/presence or trip state.
- Nested acceptance → fare lock remains one transaction.
- Existing authenticated behavior, idempotency and payment-before-trip progression remain unchanged.
- Read back every exact signature, owner, `prosecdef`, `proconfig`, ACL and final function body.

## Release boundary

The proposal ends in `ROLLBACK` and is not intended to be applied to Production. Reconcile the 328-row remote migration ledger, generate a CLI migration, apply only to isolated staging, complete runtime role tests and obtain explicit Production approval.

The body rewrite is anchored to a standalone PL/pgSQL `BEGIN` line (not arbitrary text in comments or string literals). The proposal is still dynamic and must be read back on a Production-equivalent staging clone before acceptance.
