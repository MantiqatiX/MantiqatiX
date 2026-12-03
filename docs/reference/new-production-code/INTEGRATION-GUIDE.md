# New-production-code adoption guide for MantiqatiX

## Purpose and provenance
This folder preserves selected, licensed reference material from the independent repository:
- Source repository: https://github.com/MantiqatiX/New-production-code
- Derived project: `derived/supabase-saas-auth`
- Upstream application: Next.js + Supabase SaaS starter
- Source license: MIT; see `LICENSE`.

The source remains independent. This is a reference import, not a merge of the SaaS application into MantiqatiX.

## Compatibility decision
MantiqatiX currently uses React + Vite, Supabase JS, Supabase Edge Functions, and GitHub Pages for its static frontend. The derived starter uses Next.js App Router, Next middleware/server components, Next route handlers, and organization-centric database entities.

Therefore, do NOT copy or activate the following directly:
- Next.js `app/`, `middleware.ts`, Next route handlers, Next-only Supabase SSR clients, Tailwind config, or package.json.
- Source migrations `001-006`: they create/alter organizations, organization_members, subscriptions, invitations, API keys, webhooks, and notifications. These are not a drop-in match for MantiqatiX business/branch/membership schema.
- Source generated `database.types.ts`: it describes a different database contract.
- Stripe billing handlers or webhook code: MantiqatiX's current payment provider and payment-intent lifecycle must be handled separately.

The SQL files in `supabase/tests/` are preserved as reference examples only. They target the source starter schema and MUST NOT be run against MantiqatiX or its production Supabase project.

## Reusable engineering patterns
Adapt the ideas—not the source schema—into MantiqatiX:
1. Verify the authenticated user server-side with Supabase Auth; never trust a client-provided role.
2. Resolve the active membership from the database and bind authorization to tenant, business, and branch.
3. Make invitation acceptance atomic, token-bound, expiry-aware, and email-identity-bound.
4. Prevent privilege escalation and protect the last owner/administrator where that concept exists.
5. Treat audit events as append-only and prevent client forgery of notification content.
6. Keep service-role credentials server-side; do not expose them in Vite/browser bundles.
7. Pin `search_path` in SECURITY DEFINER functions, minimize EXECUTE grants, and test anon/authenticated/service_role boundaries.
8. Test RLS with distinct users in a disposable database, including cross-tenant and cross-branch denial cases.
9. Validate webhook signatures, idempotency, event state transitions, and server-authoritative price/amount values before adopting any billing pattern.

## MantiqatiX implementation order
1. Preserve the deployed API v19 baseline and production settings.
2. Complete the open order-creation authorization candidate and its Deno typecheck/CI.
3. Audit SECURITY DEFINER functions and RLS policies against the real MantiqatiX schema.
4. Add disposable-database tests for business/branch membership isolation, role escalation, customer checkout boundaries, and notification/audit integrity.
5. Move any remaining production data flows away from localStorage/legacy JSON API paths toward Supabase/Edge Functions, module by module.
6. Run frontend build, Deno checks, unit tests, and a real staging integration test before any production rollout.

## Validation boundary
Nothing in this reference import changes Supabase migrations, Auth providers, RLS, live Edge Functions, user data, or deployment. Reference SQL is intentionally outside `supabase/migrations` and `supabase/tests` so it cannot be mistaken for executable MantiqatiX tests.
