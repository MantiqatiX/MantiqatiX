-- Review-only proposal. The SECURITY DEFINER functions below already
-- enforce tenant finance membership through assert_financial_membership(),
-- which binds authorization to auth.uid(). Their missing authenticated EXECUTE
-- grants currently prevent the deployed Edge Functions from invoking them as
-- the verified end user.
BEGIN;
REVOKE ALL ON FUNCTION public.post_financial_journal(jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_financial_journal(jsonb,jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.create_settlement_backend(character varying,character varying,character varying,character varying,numeric,numeric,numeric,numeric,character varying,character varying) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_settlement_backend(character varying,character varying,character varying,character varying,numeric,numeric,numeric,numeric,character varying,character varying) TO authenticated;
REVOKE ALL ON FUNCTION public.post_financial_journal_backend(uuid,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_financial_journal_backend(uuid,jsonb,jsonb) TO authenticated;
COMMIT;
