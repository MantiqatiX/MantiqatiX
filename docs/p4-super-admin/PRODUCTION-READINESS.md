# P4 Super Admin — Production Readiness

**Decision: NOT READY FOR PRODUCTION.**

| Gate | State | Evidence / remaining work |
|---|---|---|
| Architecture | Implemented | Isolated console and server action contract exist |
| Source/dependencies | Partial | R7 source was reconciled; no wholesale legacy UI copy |
| Database | Partial | Live schema inspected read-only; global legal documents included; membership RPC mismatch unresolved |
| Backend | Partial | Read endpoints and one audited business lifecycle RPC path implemented in source |
| Frontend | Partial | Core responsive RTL console; browser E2E and accessibility not yet verified |
| Integration | Partial | Pages route and Supabase Auth integrated; Edge Function not deployed |
| Testing | Partial | Static tests and local tenant-scope tests 9/9; latest code-head CI and isolated positive/negative tests pending |
| Security | Partial | Registry, tenant allowlist and request guards; direct RPC and broader write surfaces need review |
| Deployment/operations | Blocked | Edge Function and allowlist secret not deployed/configured |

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
