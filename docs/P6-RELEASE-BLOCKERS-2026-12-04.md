# P6 Release Blockers — 2026-12-04

## Scope and evidence

This report records source-level evidence observed in the uploaded `bizcatalog-manager (11).zip` snapshot, cross-checked against the current MantiqatiX GitHub repository and release-gate design. The archive metadata identifies an AI Studio project snapshot dated 2026-11-11. It is not proof that this archive is identical to the current GitHub main branch or the currently deployed artifact.

The archive includes R7 release claims and historical test reports. Those reports are treated as historical assertions, not independently reproduced evidence. The current P6 candidate must pass the exact-commit and environment gates independently.

## P0 — Critical release blockers found in the source snapshot

### 1. Client-controlled privileged session issuance

File: `server.ts`, route `POST /api/auth/session-token`.

The route accepts `userId`, `role` and `businessId` from the request body and signs those values without authenticating the caller or verifying the requested role against Supabase Auth and a trusted platform-admin registry. The default requested role is `super_admin`.

Impact: a caller able to reach this route can request a signed privileged session. The route must be disabled or replaced with server-side identity verification and database-backed role resolution before any production exposure.

### 2. Hard-coded authentication and payment secrets

Source-level defaults and sample values exist in:
- `server.ts`: fallback session signing secret, Paymob webhook HMAC secret and backup encryption salt.
- `src/utils/productionEnterpriseEngine.ts`: fallback session secret and backup key derivation secret.
- `src/utils/billingEngine.ts`: fallback Paymob webhook signing secret.
- `src/data/seedData.ts`: sample Paymob credential-like value and Gemini key-like value.

These are source-controlled defaults, not secure runtime secret management. Any value that was ever used in a real environment must be treated as potentially exposed and rotated through the relevant provider. Remove all insecure fallbacks and fail closed when required server secrets are absent. The frontend must never receive a service-role key or provider secret.

### 3. Weak/default administrative credentials

Files: `server.ts` and `src/data/seedData.ts`.

The admin login accepts the configured password but also accepts literal fallback values `admin` and `01010171770`. The seed configuration sets the administrator password to `admin`.

Impact: an attacker can authenticate as Super Admin using a known default. Remove compatibility bypasses, force a one-time secure bootstrap flow, use Supabase Auth plus a registered platform-admin authorization source, and revoke all legacy credentials.

### 4. Insecure local JSON database bootstrapping

File: `server.ts`, `ensureProductionDb()`.

When the local `.data/production-live-db.json` file is absent, unreadable or incompatible, the application builds and writes a new state from seed data. The startup path marks that state as official production data. This is not an authoritative database connection and can mask loss of persisted state or produce a seeded environment labelled as production.

Production must fail closed when the configured authoritative data service is unavailable. Seed data must be restricted to explicit development/test environments, and production data must not silently fall back to local JSON or demo records.

### 5. Missing server-side authentication on business-data mutation routes

The inspected source exposes routes such as `POST/PUT/DELETE /api/businesses`, `POST/PUT/DELETE /api/products`, `POST /api/production-state`, `POST /api/production/commit-all`, financial and administrative routes without a common verified authentication/authorization middleware in the route definitions inspected. This requires a complete route-by-route authorization inventory and negative tests, not UI button hiding.

Every write route must verify the Supabase access token, resolve the actor's trusted role and tenant/business/branch membership server-side, reject cross-tenant IDs, validate inputs, and audit sensitive operations. Financial changes must be atomic and idempotent.

### 6. Client-side trust boundary is not established

File: `src/context/AppContext.tsx`.

Customer/subscriber/admin login handlers set client state based on locally evaluated credentials and dispatch a server login request asynchronously without awaiting or validating its response. The inspected methods do not persist a verified server-issued session token into an authenticated API client. Client state therefore cannot be used as authorization evidence.

The UI must only reflect a successful server-side Supabase Auth session. Every backend route must independently authenticate and authorize the actor.

## P1 — Data and financial integrity blockers

- The source snapshot has a single Supabase migration file while the reports describe a larger set of production tables and policies. Reconcile the exact deployed schema, migration history, generated types, triggers, RPC functions and ACLs before making any schema claim.
- The RLS report documents broad policies, including public product reads, public order inserts and JWT role-claim based administrative bypasses. Verify the real deployed policies and replace untrusted role claims with the registered platform-admin registry and strict tenant/business/branch scope.
- The source contains a dual state model: local JSON persistence and Supabase access. Select one authoritative production data path; do not treat an in-memory/JSON snapshot as equal to Supabase.
- Validate Paymob signature verification from raw request bytes, replay protection, idempotency storage, provider amount/currency matching and server-to-server confirmation in isolated sandbox.
- Verify backup encryption key management, off-host storage, retention, isolated restore integrity and measured RPO/RTO. A JSON export/import test is not sufficient.
- Reconcile order, wallet, commission and ledger writes against database transaction guarantees and tenant RLS before enabling live money movement.

## P2 — Quality and release evidence gaps

- The archived test report states 99/99 historical tests on 2026-11-10. That is not an execution result for the current commit. Dependency installation timed out in this audit environment, and the TypeScript command then failed because `vite/client` could not be resolved without installed dependencies.
- No successful exact-head build, typecheck, lint, test, browser E2E, Android device smoke, accessibility or load-test run was reproduced from the archive in this execution.
- No current production health-check response, staging URL, immutable artifact digest, deployment identity, isolated backup/restore evidence or rollback drill was supplied with the archive.
- The archive includes Android wrapper source, but that alone does not prove a signed APK/AAB was built, installed or smoke-tested on supported devices.

## Required P6 decision

**RELEASE BLOCKED — DO NOT DEPLOY THIS ARCHIVE TO PRODUCTION.**

This is a source-based finding, not a claim that the current live site has been compromised. Confirm the affected endpoints and deployed versions against the actual environment, restrict public exposure immediately through a controlled hotfix process, and rotate any real credentials that match source-controlled defaults.

## Release acceptance sequence

1. Identify the exact production and staging repositories, commit SHAs and immutable artifact digests.
2. Remove the client-controlled session-token endpoint and all default privileged credentials/secrets.
3. Implement and test Supabase Auth verification, database-backed platform-admin resolution, and tenant/business/branch authorization on every API route.
4. Reconcile migrations, RLS, triggers, RPC, grants and generated database types against a disposable Supabase project and the current deployed schema.
5. Execute strict build/typecheck/lint/unit/integration/RLS/negative authorization/E2E/mobile/accessibility/performance/security scans on the exact candidate commit.
6. Configure isolated staging and prove backup/restore and rollback with evidence, measured RPO/RTO and named owners.
7. Deploy to staging only, verify critical journeys, attach all evidence to the exact commit and artifact.
8. Require a separate named production approver and protected production deployment process.

## Status

| Gate | Current evidence-based status |
|---|---|
| Architecture/source identity | Partial — archive identified; not yet proven identical to current main/deployed artifact |
| Build / TypeScript / lint | Blocked — dependency install timed out; `vite/client` missing in follow-up typecheck |
| Unit / integration / E2E | Not verified for current candidate |
| Authentication / authorization | Blocked — source-level privileged token issuance and default admin credentials |
| Tenant isolation / RLS | Not verified against a disposable or production schema |
| Database authority / migration integrity | Blocked — local JSON fallback and unverified live schema history |
| Payments / financial integrity | Not verified in isolated provider sandbox |
| Mobile / accessibility / performance | Not verified for current candidate |
| Backup / restore / rollback | Historical claims only; current drills not verified |
| Staging / production deployment | Not configured or not evidenced in this audit |

No percentage is assigned until the target commit and evidence set are fixed. Creating this report is not counted as implementation completion.
