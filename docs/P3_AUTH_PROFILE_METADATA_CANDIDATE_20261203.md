# P3 Auth Profile Metadata Candidate — 2026-12-03

## Scope

This candidate connects the authenticated Supabase account to a dedicated profile form in the existing user-profile modal.

- The Auth user ID and email remain the identity source.
- Display name and contact phone are read from and saved to the signed-in user's Supabase Auth `user_metadata`.
- The profile form verifies the active user with `auth.getUser()` before saving and rejects a user-ID mismatch.
- Email is read-only in this slice; changing it requires a separate email-confirmation flow.
- The phone field is explicitly marked unverified. It is profile contact data, not Supabase Auth phone verification.
- The Supabase-authenticated profile path bypasses legacy DEMO customer/subscriber profile records.

## Security boundary

Supabase `user_metadata` is user-editable. It must never be used to infer or grant a role, tenant, business, branch, membership, or permission. The normalizer returns only `fullName` and `phone`; membership and platform-admin checks remain separate server-backed flows.

No Production database schema, migration history, RLS policy, grant, Auth provider configuration, secret, Edge Function, role, membership, or user record was changed by this candidate.

## Verification

- Added unit tests for metadata normalization, Google display-name fallback, malformed values, and exclusion of role/tenant/permission claims.
- Added the test to the GitHub Pages and source-verification workflows.
- CI on the pull request must pass TypeScript, source-safety, unit-test, and Pages build checks before merge.

## Remaining P3 gates

- Decide and implement a durable application profile table only after reconciling existing profile/media tables and production RLS; Auth metadata is a safe first profile surface, not a replacement for tenant-owned business records.
- Add owner-approved phone verification and account email-change UX.
- Bind selected memberships to server-validated business/branch scopes for all operations.
- Run positive and negative end-to-end tests for customer, owner, manager, staff, and platform-admin actors.
- Keep the Super Admin dashboard and business/employee write operations closed until server-side authorization proof passes.
