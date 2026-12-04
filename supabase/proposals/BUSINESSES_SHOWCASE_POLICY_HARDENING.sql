-- Review-only proposal. Public directory access is already served by the
-- service-role public-catalog-directory Edge Function, which returns an explicit
-- sanitized projection. Keep tenant-member access through businesses_member_select.
BEGIN;

DROP POLICY IF EXISTS "Public can view official showcase businesses"
  ON public.businesses;

COMMIT;
