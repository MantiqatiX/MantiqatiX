# P3 Implementation

## Completed and merged

- Supabase-backed profile display and update using Auth metadata after a verified active-user ID check.
- Supabase identity remains distinct from application roles; guest-role authenticated users can reach their own profile.
- Membership response normalization preserves tenant/business/branch scope fields.
- Scoped owner employee-management panel is merged and remains feature-flagged off.

## In progress / blocked

- Verify real Production/DEMO OTP and Google OAuth configuration and callback flows.
- Complete employee activation/revocation and legal-gate tests in isolated staging.
- Reconcile the historical employee schema/RPC migration chain.
- Complete multi-actor browser E2E and security acceptance.
- Add approved email-change and phone-verification flows.
