# P3 Testing

## Existing tests

- `npm run test:supabase-user-profile`
- `npm run test:supabase-memberships`
- `npm run test:business-employees`

These scripts are part of the source-verification workflow. Historical PR evidence documents successful CI for the merged profile and employee-panel changes.

## Required additional acceptance

- OTP signup/sign-in, expired OTP, unconfirmed identity, resend, logout and session restoration.
- Google OAuth callback, redirect allowlist, cancellation and account-linking behavior.
- One customer; owner with business-wide scope; owner with branch scope; manager; staff; employee; unassigned Auth user; registered platform admin.
- Cross-tenant, cross-business and cross-branch denial.
- Membership changes, session refresh, suspension, termination and revocation.
- Employee invitation exact-email match, confirmed Auth identity, first activation and reactivation.
- Legal consent present/missing and actor-versus-subject correctness.
- Mobile/desktop accessibility and RTL flows.

Do not claim these scenarios are fully verified until exact automated/browser test evidence is recorded.
