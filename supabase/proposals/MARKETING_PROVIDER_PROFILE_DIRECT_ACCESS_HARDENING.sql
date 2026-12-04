-- Review-only Production hardening proposal.
-- Production evidence: public.marketing_provider_profiles has a broad ACTIVE-row
-- SELECT policy for anon/authenticated and direct SELECT grants. The current
-- public directory Edge Function reads this table with service_role and selects
-- only the display-safe fields listed below. Browser code consumes that Edge
-- Function; do not expose the base table directly to API roles.
--
-- Apply only after exact-head CI, API contract review, staging role tests,
-- migration reconciliation, and rollback rehearsal.
BEGIN;

DROP POLICY IF EXISTS "Public can view active marketing providers"
  ON public.marketing_provider_profiles;

REVOKE SELECT ON TABLE public.marketing_provider_profiles
  FROM anon, authenticated;

COMMIT;
