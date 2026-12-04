-- Review-only proposal. The SECURITY DEFINER functions below already
-- enforce tenant finance membership through assert_financial_membership(),
-- which binds authorization to auth.uid(). Their missing authenticated EXECUTE
-- grants currently prevent the deployed Edge Functions from invoking them as
-- the verified end user.
BEGIN;
REVOKE ALL ON FUNCTION public.post_financial_journal(jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_financial_journal(jsonb,jsonb) TO authenticated;

-- create_settlement_backend remains ungranted pending beneficiary-to-tenant ownership validation; authenticated execution is intentionally deferred.
REVOKE ALL ON FUNCTION public.post_financial_journal_backend(uuid,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_financial_journal_backend(uuid,jsonb,jsonb) TO authenticated;
COMMIT;
