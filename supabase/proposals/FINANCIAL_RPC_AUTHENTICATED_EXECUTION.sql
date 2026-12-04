-- Review-only proposal. Apply only after FINANCIAL_JOURNAL_BACKEND_SCOPE_HARDENING.sql.
BEGIN;
REVOKE ALL ON FUNCTION public.post_financial_journal(jsonb,jsonb) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.post_financial_journal_backend(uuid,jsonb,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.post_financial_journal_backend(uuid,jsonb,jsonb) TO authenticated;
COMMIT;
