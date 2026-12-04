# P5 reference-source review

Reviewed the corresponding paths in `MantiqatiX/New-production-code` before deciding whether to reuse code.

## Mkdirs
- Inspected `derived/mkdirs/src/lib/rate-limit-key.mjs`.
- The available derived path contains a SHA-256 rate-limit bucket-key helper, not a complete SaaS organization, membership, subscription, or inventory module.
- Not reused: P5's critical controls are enforced by PostgreSQL row locks, actor-bound membership checks, idempotency keys, and server-side transaction boundaries. A client-independent rate-limit bucket helper does not solve those requirements.
- No source file was copied.

## Supabase SaaS Auth
- Inspected `derived/supabase-saas-auth/README.md`, `DERIVATION-NOTES.md`, `supabase/migrations/005_security_consistency.sql`, and `006_rls_bootstrap_and_webhook_recovery.sql`.
- The starter is a Next.js/Stripe organization-auth application with an MIT license (Copyright 2025 Edraid; pinned upstream commit documented in its derivation notes).
- Relevant architectural ideas: membership-derived authorization, narrow role policies, SECURITY DEFINER search-path hardening, and webhook event idempotency.
- Not copied: its organizations schema, auth flows, Stripe implementation, and Next.js route handlers are not compatible with MantiqatiX's existing React/Vite + Supabase Auth + tenants/businesses/user_memberships model. P5 uses the existing MantiqatiX membership schema instead.

## Mercur
- Inspected `external-vendor/mercur/README.md`, `.SOURCE-COMMIT`, `apps/api/src/workflows/hooks/offers-created.ts`, and `apps/api/src/scripts/simulate-stripe-payouts.ts`.
- Mercur is a MedusaJS-based multi-vendor marketplace. The preserved source is MIT (Copyright 2025 Rigby) and pinned to commit `4d643f4c278fb1f0e9828168a41eb0aa4a5c3987`.
- Relevant concepts: line/offer snapshots, seller/tenant scoping, explicit workflow boundaries, and provider-confirmed payout states.
- Not copied: Medusa workflows, Stripe payout code, and vendor marketplace schema would create a parallel backend and payment model. No files under `external-vendor/mercur` were modified.

## Provenance and licensing
- No source code from these three references was copied into P5.
- The existing upstream snapshots and license files remain untouched.
- This document records reference review only; it does not claim that a third-party implementation has been independently audited or certified.
