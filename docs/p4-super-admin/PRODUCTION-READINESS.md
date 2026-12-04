# P4 Super Admin — Production Readiness

**Decision: NOT READY FOR PRODUCTION.**

**Evidence-based weighted completion: 58/100.** This is an engineering progress score, not a launch authorization.

| Gate | State | Evidence / remaining work |
|---|---|---|
| Architecture | 8/10 — Implemented | Isolated console, action boundaries and data flow documented |
| Source/dependencies | 7/10 — Implemented | R7 source reconciled; legacy UI not copied wholesale; CI exact-head green |
| Database | 5/15 — Partial | Live schema/RLS inspected read-only; global legal documents included; membership RPC mismatch unresolved |
| Backend | 9/15 — Partial | Read endpoints and one audited business lifecycle RPC path; no dedicated writes for other domains |
| Frontend | 7/10 — Implemented | RTL console, stale-request protection and basic accessibility attributes; browser E2E and full accessibility audit pending |
| Integration | 6/10 — Partial | Pages route and Supabase Auth integrated; Edge Function source is not deployed |
| Testing | 8/15 — Partial | Exact-head source-verification CI and Pages build passed at the prior code checkpoint; local tenant-scope tests 9/9; isolated positive/negative tests pending |
| Security | 7/10 — Partial | Registry, allowlist and request guards; direct RPC exposure, isolated auth tests and broader write surfaces need review |
| Deployment/operations | 1/5 — Blocked | Edge Function and allowlist secret not deployed/configured; production rollback/monitoring gates pending |

## Current GitHub evidence

- PR #157, branch `p4/platform-admin-console-readonly-20261204-r2`.
- Previous fully verified application-code checkpoint: `bf7b3f22d99ad6c1fe9d07a262e0e23e26b3007a`.
- Source verification run `47236924818`: success.
- Pages workflow run `47236924855`: build success; deploy skipped for pull request.
- Additional search hardening, tab-state isolation and documentation-triggered CI changes are now on the branch; their latest exact-head run must complete before updating the verified checkpoint.
- PR remains draft and open; it is not merged. Branch divergence from `main` is reviewed separately before merge.

## Required before production use

1. Review and approve the exact PR head and all CI checks.
2. Reconcile branch divergence against current main without force-pushing or losing changes.
3. Configure a reviewed tenant allowlist in the intended isolated environment.
4. Deploy only to an isolated project after schema and RPC parity verification.
5. Create an approved synthetic root identity and test non-root/anonymous denials.
6. Test business lifecycle actions against synthetic businesses and verify audit events.
7. Verify global legal documents with NULL tenant_id are visible without exposing tenant-scoped documents outside the allowlist.
8. Resolve membership ID/RPC mismatch and complete isolated SQL tests before enabling membership writes.
9. Implement separately reviewed root-gated contracts for subscriptions, content publishing and taxonomy changes.
10. Complete browser E2E, mobile, accessibility and performance checks.
11. Obtain explicit owner approval before Production deployment or data mutation.

No production deployment, merge, migration or secret change is authorized by this readiness document.
