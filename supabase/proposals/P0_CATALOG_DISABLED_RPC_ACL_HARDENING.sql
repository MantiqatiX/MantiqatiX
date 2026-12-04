-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Close direct authenticated invocation of the combined catalogue
-- item+price RPC while its Edge Function action remains release-gated.
-- Production inspection found the RPC is SECURITY DEFINER and EXECUTE is
-- granted to authenticated. The catalog-admin Edge Function intentionally
-- returns ITEM_METADATA_PRESERVATION_REQUIRED for ITEM_PRICE_UPSERT, but direct
-- PostgREST RPC calls bypass that Edge Function action gate.
-- The current MantiqatiX repository has no direct caller of this RPC. Confirm
-- there are no external/legacy clients before applying this ACL proposal.
-- No replacement grant is added; a future release must explicitly grant the
-- approved entry point after metadata-preservation tests pass.

REVOKE ALL ON FUNCTION public.upsert_catalog_item_and_price_backend(
  character varying,
  uuid,
  character varying,
  character varying,
  character varying,
  character varying,
  text,
  text,
  text,
  character varying,
  numeric,
  jsonb,
  uuid,
  character varying,
  numeric,
  timestamp with time zone,
  timestamp with time zone
) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.upsert_catalog_item_and_price_backend(
  character varying,
  uuid,
  character varying,
  character varying,
  character varying,
  character varying,
  text,
  text,
  text,
  character varying,
  numeric,
  jsonb,
  uuid,
  character varying,
  numeric,
  timestamp with time zone,
  timestamp with time zone
) FROM anon;

REVOKE ALL ON FUNCTION public.upsert_catalog_item_and_price_backend(
  character varying,
  uuid,
  character varying,
  character varying,
  character varying,
  character varying,
  text,
  text,
  text,
  character varying,
  numeric,
  jsonb,
  uuid,
  character varying,
  numeric,
  timestamp with time zone,
  timestamp with time zone
) FROM authenticated;
