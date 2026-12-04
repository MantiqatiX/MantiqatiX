# P4 Super Admin — Changelog

## 2026-12-04

- Added isolated platform-root console entry in the actual public Pages landing component.
- Added an authenticated Edge Function with fresh private-registry verification.
- Added read views for overview, businesses, memberships/users, subscriptions, legal documents, taxonomy and audit events.
- Added business rename/deactivate/restore through an existing audited RPC.
- Added server-side tenant allowlist enforcement and explicit synthetic/non-production tenant rejection, including fail-closed handling for malformed settings metadata.
- Avoided unnecessary full business-ID scans for actions that do not need subscription resolution.
- Added race-safe tab request handling and corrected pagination when multiple memberships belong to one user.
- Exposed membership IDs and tenant/business/branch scope in the read-only user view.
- Corrected legal-document reads to include platform-global rows with NULL tenant_id while retaining allowlisted tenant scoping; tenant IDs are validated before building the PostgREST filter.
- Kept membership, subscription, legal-content, taxonomy and commission writes disabled pending verified server contracts.
- No production database, Auth, RLS, grants, secrets, Edge Functions or records changed.
