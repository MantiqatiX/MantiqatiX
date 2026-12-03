-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Read-only Production/DEMO recheck: 2026-12-04.
-- Do not apply until the full Production migration history is reconciled,
-- a CLI-generated migration is created, and isolated staging tests pass.
--
-- Finding addressed:
-- 1) The current trigger is UPDATE-only, so first ACTIVE EMPLOYEE/STAFF
--    membership INSERTs do not invoke the legal activation gate.
-- 2) On reactivation UPDATEs, the trigger passes the employee subject ID to
--    public.legal_assert_action(). That public helper compares auth.uid() with
--    the subject and can raise LEGAL_AUTH_MISMATCH for an owner actor.
-- 3) Production and DEMO currently differ in the trigger function search_path.
--
-- This proposal keeps actor authorization in the existing owner/HR RPC.
-- The private helper below only evaluates the subject's required consents.
-- It is not executable by browser roles.

CREATE OR REPLACE FUNCTION private.legal_assert_action_for_subject(
  p_user_id uuid,
  p_action_key text,
  p_business_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_audience text;
  v_req record;
  v_doc record;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'LEGAL_AUTH_REQUIRED';
  END IF;

  SELECT upper(m.role)
    INTO v_audience
  FROM public.user_memberships m
  WHERE m.user_id = p_user_id
    AND coalesce(m.status, 'ACTIVE') = 'ACTIVE'
    AND (
      p_business_id IS NULL
      OR m.business_id = p_business_id
      OR m.business_id IS NULL
    )
  ORDER BY CASE WHEN m.business_id = p_business_id THEN 0 ELSE 1 END
  LIMIT 1;

  v_audience := coalesce(v_audience, 'CUSTOMER');

  FOR v_req IN
    SELECT *
    FROM public.legal_requirements
    WHERE action_key = p_action_key
      AND enabled
      AND required
  LOOP
    SELECT *
      INTO v_doc
    FROM public.legal_effective_version(
      v_req.document_type,
      v_req.target_audience,
      p_business_id
    );

    IF NOT FOUND THEN
      RAISE EXCEPTION 'LEGAL_DOCUMENT_NOT_PUBLISHED:%', v_req.document_type;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_consents c
      WHERE c.user_id = p_user_id
        AND c.document_id = v_doc.document_id
        AND c.document_version_id = v_doc.version_id
        AND c.consent_status = 'ACCEPTED'
        AND c.content_hash = v_doc.content_hash
    ) THEN
      RAISE EXCEPTION 'LEGAL_CONSENT_REQUIRED:%:%',
        v_req.document_type, v_doc.version_id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'allowed', true,
    'action_key', p_action_key,
    'audience', v_audience
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.legal_assert_action_for_subject(uuid, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.legal_assert_action_for_subject(uuid, text, uuid) FROM anon;
REVOKE ALL ON FUNCTION private.legal_assert_action_for_subject(uuid, text, uuid) FROM authenticated;
REVOKE ALL ON FUNCTION private.legal_assert_action_for_subject(uuid, text, uuid) FROM service_role;

CREATE OR REPLACE FUNCTION public.legal_gate_employee_activation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'ACTIVE'
     AND upper(coalesce(NEW.role, '')) IN ('EMPLOYEE', 'STAFF')
     AND (
       TG_OP = 'INSERT'
       OR OLD.status IS DISTINCT FROM NEW.status
       OR upper(coalesce(OLD.role, '')) IS DISTINCT FROM upper(coalesce(NEW.role, ''))
     )
  THEN
    PERFORM private.legal_assert_action_for_subject(
      NEW.user_id,
      'EMPLOYEE_ACTIVATION',
      NEW.business_id
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_legal_employee_activation ON public.user_memberships;

CREATE TRIGGER trg_legal_employee_activation
BEFORE INSERT OR UPDATE OF status, role
ON public.user_memberships
FOR EACH ROW
EXECUTE FUNCTION public.legal_gate_employee_activation();
