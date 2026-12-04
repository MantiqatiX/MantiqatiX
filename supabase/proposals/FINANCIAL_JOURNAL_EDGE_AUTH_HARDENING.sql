-- Review-only proposal. It restores the intended authenticated financial-journal
-- flow without exposing the existing low-level SECURITY DEFINER function directly.
BEGIN;

-- The existing low-level function uses unqualified public relations. Keep public
-- in the path, but exclude pg_temp and put trusted system schemas first.
ALTER FUNCTION public.post_financial_journal(jsonb, jsonb)
  SET search_path TO 'pg_catalog, public, auth';

-- Authenticated wrapper derives identity only from the verified JWT. It serializes
-- journal IDs, rejects duplicate IDs rather than appending new lines to an old
-- posted journal, and delegates accounting validation/posting to the existing RPC.
CREATE OR REPLACE FUNCTION public.post_financial_journal_authenticated(
  p_entry jsonb,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_tenant text;
  v_id text;
  v_entry jsonb;
BEGIN
  IF v_actor IS NULL OR COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF p_entry IS NULL OR pg_catalog.jsonb_typeof(p_entry) <> 'object' THEN
    RAISE EXCEPTION 'JOURNAL_ENTRY_REQUIRED';
  END IF;
  IF p_lines IS NULL OR pg_catalog.jsonb_typeof(p_lines) <> 'array' OR pg_catalog.jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'JOURNAL_LINES_REQUIRED';
  END IF;

  v_tenant := NULLIF(p_entry ->> 'tenant_id', '');
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'TENANT_REQUIRED'; END IF;
  PERFORM public.assert_financial_membership(v_tenant);

  v_id := COALESCE(NULLIF(p_entry ->> 'id', ''), pg_catalog.gen_random_uuid()::text);
  v_entry := p_entry || pg_catalog.jsonb_build_object('id', v_id);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tenant || ':' || v_id, 0)
  );

  IF EXISTS (
    SELECT 1 FROM public.journal_entries je WHERE je.id = v_id
  ) THEN
    RAISE EXCEPTION 'JOURNAL_ID_ALREADY_EXISTS';
  END IF;

  RETURN public.post_financial_journal(v_entry, p_lines);
END;
$function$;

REVOKE ALL ON FUNCTION public.post_financial_journal_authenticated(jsonb, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_financial_journal_authenticated(jsonb, jsonb)
  TO authenticated;

COMMIT;
