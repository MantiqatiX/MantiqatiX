-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Read-only Production recheck: 2026-12-04.
-- Do not apply until the full Production migration history is reconciled,
-- a CLI-generated migration is created, and isolated staging tests pass.
--
-- Defects addressed:
-- 1) The live trigger is UPDATE OF status only; first ACTIVE EMPLOYEE/STAFF
--    membership INSERTs bypass the legal activation gate.
-- 2) On conflict updates, the live trigger passes NEW.user_id to
--    public.legal_assert_action(), which compares auth.uid() to the subject
--    and rejects a distinct owner actor with LEGAL_AUTH_MISMATCH.
-- 3) The live trigger SECURITY DEFINER search_path differs between
--    Production (public) and DEMO (public, pg_temp).
--
-- Authorization to manage the membership remains in the existing
-- mnty_business_employee_upsert RPC. This trigger only checks the employee
-- subject's required legal consent; it does not grant actor authority.
-- It intentionally does NOT enable the currently-disabled legal requirement.

CREATE OR REPLACE FUNCTION private.legal_assert_employee_activation_consent(
  p_user_id uuid,
  p_business_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_req record;
  v_doc record;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'LEGAL_AUTH_REQUIRED';
  END IF;

  -- The effective-version resolver accepts NULL business IDs, which bypasses
  -- sector filtering. Employee activation must always be tied to a business.
  IF p_business_id IS NULL THEN
    RAISE EXCEPTION 'LEGAL_BUSINESS_SCOPE_REQUIRED';
  END IF;

  FOR v_req IN
    SELECT r.document_type, r.target_audience
    FROM public.legal_requirements AS r
    WHERE r.action_key = 'EMPLOYEE_ACTIVATION'
      AND r.enabled IS TRUE
      AND r.required IS TRUE
  LOOP
    IF upper(coalesce(v_req.target_audience, '')) NOT IN ('EMPLOYEE', 'ALL') THEN
      RAISE EXCEPTION 'LEGAL_REQUIREMENT_AUDIENCE_MISMATCH';
    END IF;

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

    -- legal_effective_version(..., 'ALL', ...) does not filter document
    -- audiences. Explicitly prevent an ALL requirement from selecting an
    -- owner-only or otherwise non-employee agreement.
    IF NOT EXISTS (
      SELECT 1
      FROM public.legal_documents AS d
      WHERE d.id = v_doc.document_id
        AND (
          d.target_audience @> ARRAY['ALL']::text[]
          OR d.target_audience @> ARRAY['EMPLOYEE']::text[]
        )
    ) THEN
      RAISE EXCEPTION 'LEGAL_DOCUMENT_AUDIENCE_MISMATCH';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_consents AS c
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
    'action_key', 'EMPLOYEE_ACTIVATION'
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.legal_assert_employee_activation_consent(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.legal_assert_employee_activation_consent(uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION private.legal_assert_employee_activation_consent(uuid, uuid) FROM authenticated;
REVOKE ALL ON FUNCTION private.legal_assert_employee_activation_consent(uuid, uuid) FROM service_role;

CREATE OR REPLACE FUNCTION public.legal_gate_employee_activation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_check_consent boolean := false;
BEGIN
  IF NEW.status = 'ACTIVE'
     AND upper(coalesce(NEW.role, '')) IN ('EMPLOYEE', 'STAFF')
  THEN
    IF TG_OP = 'INSERT' THEN
      v_check_consent := true;
    ELSIF TG_OP = 'UPDATE' THEN
      v_check_consent :=
        OLD.status IS DISTINCT FROM NEW.status
        OR upper(coalesce(OLD.role, '')) IS DISTINCT FROM upper(coalesce(NEW.role, ''));
    END IF;
  END IF;

  IF v_check_consent THEN
    PERFORM private.legal_assert_employee_activation_consent(
      NEW.user_id,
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
