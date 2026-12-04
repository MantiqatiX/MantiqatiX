# P5 Purchase Orders UI — Changelog
## 2026-12-04
- Added purchase-order workspace to the existing merchant dashboard.
- Added exact business membership resolution and caller-JWT Edge Function adapter.
- Added list/detail, draft creation, item lines, submit/approve and item-level receiving UI.
- Added a caller-scoped lookup RPC and Edge Function for product and warehouse projections; the browser no longer queries those tables directly.
- Added client/access/lookup source-contract tests and included them in `verify:source`.
- Added tenant-scope state reset, cancellation of stale async lookup results and stable line/receipt retry IDs.
- Documented DB dependencies, access boundaries, residual tests and production blockers.

- Fixed approval visibility for `PENDING_APPROVAL`, which the backend assigns to high-value orders; approval remains restricted to approver roles and is still enforced server-side.
- Added a regression contract for `SUBMITTED` and `PENDING_APPROVAL` state recognition.

- Bounded caller-supplied `X-Request-Id` values to a 64-character safe character set across all seven P5 Edge Functions; invalid values now receive a generated UUID.
- Added a source-contract regression test covering request-ID bounds across all seven functions.
