-- Review-only proposal. These functions were inspected in Production as
-- SECURITY DEFINER and executable by authenticated users. Keep public/auth
-- resolution for their existing bodies, but remove pg_temp from the path and
-- put pg_catalog first. No function body, owner, or ACL is changed.
BEGIN;

ALTER FUNCTION public.admin_create_global_ad(
  character varying, text, text, timestamp with time zone, timestamp with time zone
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.claim_digital_page_payment_intent_backend(
  uuid, text, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.create_education_request_backend(
  uuid, text, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.create_indrive_bid_backend(
  uuid, uuid, text, text, numeric, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.create_indrive_request_backend(
  uuid, text, text, text, text, numeric, text, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.create_job_backend(
  uuid, text, character varying, uuid, text, text, text, text, text, text, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.create_medical_appointment_backend(
  uuid, text, uuid, text, bigint, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.finalize_digital_page_payment_intent_backend(
  uuid, uuid, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.fulfill_digital_page_publish(
  uuid, uuid, uuid
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.mark_notifications_read_backend(
  character varying
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.release_digital_page_payment_intent_claim_backend(
  uuid, uuid, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.submit_job_application_backend(
  uuid, uuid, text, text, text, text
) SET search_path TO 'pg_catalog, public, auth';

ALTER FUNCTION public.update_medical_appointment_status_backend(
  uuid, text, text
) SET search_path TO 'pg_catalog, public, auth';

COMMIT;
