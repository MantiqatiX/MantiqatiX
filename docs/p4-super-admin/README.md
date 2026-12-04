# P4 — Super Admin Console

**Status:** Incremental implementation; not production-complete.  
**Application:** MantiqatiX React + TypeScript + Vite + Supabase.  
**Implementation PR:** [#157](https://github.com/MantiqatiX/mantiqaTix/pull/157).

## Purpose

Provide a separate platform-root console for platform operations without unlocking the legacy merchant/admin dashboard. The console is available only after Supabase Auth identity verification and a successful private platform-admin registry check.

## Current capabilities

- Overview counts for businesses, memberships, subscriptions, legal documents and audit events.
- Read-only lists for businesses, users/memberships, subscriptions, legal documents, taxonomy and the last 30 days of audit events.
- Audited business rename, deactivate and restore through the existing SECURITY DEFINER RPC.
- Explicit tenant allowlist enforced by the Edge Function.
- Fail-closed detection for test, demo, staging, preview, synthetic-data and related non-production tenants.
- Bounded JSON requests, no-store responses, origin allowlist and bounded pagination.

## Deliberately disabled

- Membership suspension, restoration and role changes. The live membership ID column is varchar and includes legacy non-UUID identifiers; the existing write RPC accepts UUID. A text-safe replacement remains a proposal pending isolated execution and review.
- Subscription writes, legal-content publishing, taxonomy changes and commission-rule writes. No verified platform-root write contract was approved for these operations.
- Deployment of the new Edge Function to Production or DEMO.

## Safety boundary

No production schema, data, Auth configuration, RLS policy, grant, secret, Edge Function or deployment was changed while preparing this module. The Edge Function source in this PR is not deployed. Production release requires explicit owner approval.

See the companion architecture, database, security, testing and readiness documents in this directory.
