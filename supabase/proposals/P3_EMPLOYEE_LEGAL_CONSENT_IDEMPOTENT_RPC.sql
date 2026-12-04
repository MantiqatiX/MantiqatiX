-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Requires migration-history reconciliation and isolated PostgreSQL tests.
-- Never apply directly to Production or DEMO.
--
-- Purpose:
-- 1) Serialize concurrent employee acceptance attempts for one user/document/version.
-- 2) Revalidate the confirmed Auth identity, current employee invitation,
--    enabled requirement, audience, and effective version in this transaction.
-- 3) Lock the selected legal document/version against concurrent publication
--    until this transaction commits.
-- 4) Return an existing accepted consent without creating another consent or
--    audit row on retries.
--
-- This RPC is intended to be called only by the authenticated onboarding
-- Edge Function using service_role after verifying the bearer token.

CREATE OR REPLACE FUNCTION public.record_employee_legal_consent_idempotent(
  p_user_id uuid,
  p_business_id uuid,
  p_document_id uuid,
  p_document_version_id uuid,
  p_ip_address text DEFAULT NULL,
  p_user_agent text DEFAULT NULL,
  p_device_info jsonb DEFAULT '{}'::jsonb,
  p_session_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_auth_email text;
  v_employee_row_id uuid;
  v_req record;
  v_effective record;
  v_locked_version record;
  v_locked_document record;
  v_matches_requirement boolean := false;
  v_existing record;
  v_consent_id uuid;
  v_integrity text;
  v_now timestamptz;
BEGIN
  IF p_user_id IS NULL OR p_business_id IS NULL
     OR p_document_id IS NULL OR p_document_version_id IS NULL THEN
    RAISE EXCEPTION 'EMPLOYEE_LEGAL_SCOPE_REQUIRED';
  END IF;

  IF octet_length(coalesce(p_device_info, '{}'::jsonb)::text) > 2048
     OR length(coalesce(p_session_id, '')) > 128 THEN
    RAISE EXCEPTION 'EMPLOYEE_LEGAL_METADATA_TOO_LARGE';
  END IF;

  SELECT lower(trim(u.email))
    INTO v_auth_email
  FROM auth.users AS u
  WHERE u.id = p_user_id
    AND u.email_confirmed_at IS NOT NULL
    AND coalesce(u.is_anonymous, false) IS FALSE;

  IF v_auth_email IS NULL OR v_auth_email = '' THEN
    RAISE EXCEPTION 'CONFIRMED_AUTH_EMAIL_REQUIRED';
  END IF;

  -- Keep the invitation/roster row stable until consent is recorded.
  SELECT e.id
    INTO v_employee_row_id
  FROM public.business_employees AS e
  WHERE e.business_id = p_business_id
    AND lower(trim(e.email)) = v_auth_email
    AND upper(e.status) IN ('INVITED', 'ACTIVE')
    AND (e.user_id IS NULL OR e.user_id = p_user_id)
  ORDER BY e.id
  LIMIT 1
  FOR SHARE;

  IF v_employee_row_id IS NULL THEN
    RAISE EXCEPTION 'EMPLOYEE_INVITATION_NOT_ELIGIBLE';
  END IF;

  -- Keep business sector configuration stable while resolving the effective
  -- agreement for this acceptance transaction.
  PERFORM 1
  FROM public.businesses AS b
  WHERE b.id = p_business_id
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMPLOYEE_BUSINESS_SCOPE_UNAVAILABLE';
  END IF;

  -- Serialize same-user/same-version attempts. Hash collisions only serialize
  -- unrelated requests; they cannot weaken correctness.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      p_user_id::text || ':' || p_document_id::text || ':' || p_document_version_id::text,
      0
    )
  );

  -- Read requirement configuration without row locks. The live publisher locks
  -- the draft version and document before updating legal_requirements. Locking
  -- requirements first here would invert that order and can deadlock with a
  -- concurrent legal_publish_version call. The activation trigger remains the
  -- final authority and re-evaluates the current requirement state at activation.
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
      INTO v_effective
    FROM public.legal_effective_version(
      v_req.document_type,
      v_req.target_audience,
      p_business_id
    );

    IF NOT FOUND THEN
      RAISE EXCEPTION 'LEGAL_DOCUMENT_NOT_PUBLISHED:%', v_req.document_type;
    END IF;

    IF v_effective.document_id = p_document_id
       AND v_effective.version_id = p_document_version_id THEN
      v_matches_requirement := true;

      -- Match the live publisher's observed lock order exactly: version first,
      -- document second. The Production EXPLAIN plan for legal_publish_version
      -- locks legal_document_versions before legal_documents. Keep the same
      -- order here to avoid a version/document lock cycle during publication.
      SELECT v.id AS version_id, v.document_id,
             v.content_hash, v.content, v.version_number
        INTO v_locked_version
      FROM public.legal_document_versions AS v
      WHERE v.id = p_document_version_id
        AND v.document_id = p_document_id
        AND v.status = 'PUBLISHED'
        AND coalesce(v.effective_at, v.published_at, now()) <= now()
      FOR SHARE;

      IF NOT FOUND OR v_locked_version.content_hash IS NULL
         OR v_locked_version.content_hash !~ '^[a-fA-F0-9]{64}
      SELECT *
        INTO v_effective
      FROM public.legal_effective_version(
        v_req.document_type,
        v_req.target_audience,
        p_business_id
      );

      IF NOT FOUND THEN
        RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT';
      END IF;
      IF v_effective.document_id IS DISTINCT FROM p_document_id
         OR v_effective.version_id IS DISTINCT FROM p_document_version_id
         OR v_effective.content_hash IS DISTINCT FROM v_locked_version.content_hash THEN
        RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT';
      END IF;
    END IF;
  END LOOP;

  IF NOT v_matches_requirement THEN
    RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT_OR_REQUIRED';
  END IF;

  -- Reuse an existing acceptance without creating a second consent/audit event.
  SELECT c.id, c.content_hash, c.consented_at
    INTO v_existing
  FROM public.user_consents AS c
  WHERE c.user_id = p_user_id
    AND c.document_id = p_document_id
    AND c.document_version_id = p_document_version_id
    AND upper(c.account_type) = 'EMPLOYEE'
    AND c.consent_status = 'ACCEPTED'
    AND c.content_hash = v_locked_version.content_hash
  ORDER BY c.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'consent_id', v_existing.id,
      'document_id', p_document_id,
      'document_version_id', p_document_version_id,
      'content_hash', v_existing.content_hash,
      'consented_at', v_existing.consented_at,
      'already_accepted', true
    );
  END IF;

  v_now := clock_timestamp();

  INSERT INTO public.user_consents(
    user_id, account_type, document_id, document_version_id,
    agreement_id, consent_status, ip_address, user_agent, device_info,
    session_id, content_hash, source
  )
  VALUES(
    p_user_id, 'EMPLOYEE', p_document_id, p_document_version_id,
    NULL, 'ACCEPTED', p_ip_address, p_user_agent,
    coalesce(p_device_info, '{}'::jsonb), p_session_id,
    v_locked_version.content_hash, 'EMPLOYEE_ONBOARDING'
  )
  RETURNING id INTO v_consent_id;

  v_integrity := pg_catalog.encode(
    extensions.digest(
      convert_to(
        p_user_id::text || ':' || v_consent_id::text || ':' ||
        p_document_version_id::text || ':' ||
        v_locked_version.content_hash || ':' || v_now::text,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  INSERT INTO public.consent_audit_log(
    user_id, account_type, document_id, document_version_id,
    agreement_id, consent_id, event_type, consent_status, content_hash,
    ip_address, user_agent, device_info, session_id, actor_user_id,
    integrity_hash, event_at, metadata
  )
  VALUES(
    p_user_id, 'EMPLOYEE', p_document_id, p_document_version_id,
    NULL, v_consent_id, 'CONSENT_RECORDED', 'ACCEPTED',
    v_locked_version.content_hash, p_ip_address, p_user_agent,
    coalesce(p_device_info, '{}'::jsonb), p_session_id, p_user_id,
    v_integrity, v_now,
    jsonb_build_object('source', 'EMPLOYEE_ONBOARDING', 'idempotent', true)
  );

  RETURN jsonb_build_object(
    'consent_id', v_consent_id,
    'document_id', p_document_id,
    'document_version_id', p_document_version_id,
    'content_hash', v_locked_version.content_hash,
    'consented_at', v_now,
    'already_accepted', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) FROM anon;
REVOKE ALL ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) TO service_role;
 THEN
        RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT_OR_INTEGRITY_INVALID';
      END IF;

      SELECT d.id AS document_id
        INTO v_locked_document
      FROM public.legal_documents AS d
      WHERE d.id = p_document_id
        AND d.status = 'PUBLISHED'
        AND (d.target_audience @> ARRAY['ALL']::text[]
             OR d.target_audience @> ARRAY['EMPLOYEE']::text[])
        AND (
          cardinality(d.sector_codes) = 0
          OR EXISTS (
            SELECT 1 FROM public.businesses AS b
            WHERE b.id = p_business_id
              AND upper(coalesce(b.settings->>'sector', '')) =
                  ANY(SELECT upper(x) FROM unnest(d.sector_codes) AS x)
          )
        )
      FOR SHARE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT_OR_INTEGRITY_INVALID';
      END IF;

      SELECT *
        INTO v_effective
      FROM public.legal_effective_version(
        v_req.document_type,
        v_req.target_audience,
        p_business_id
      );

      IF NOT FOUND THEN
        RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT';
      END IF;
      IF v_effective.document_id IS DISTINCT FROM p_document_id
         OR v_effective.version_id IS DISTINCT FROM p_document_version_id
         OR v_effective.content_hash IS DISTINCT FROM v_locked_version.content_hash THEN
        RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT';
      END IF;
    END IF;
  END LOOP;

  IF NOT v_matches_requirement THEN
    RAISE EXCEPTION 'LEGAL_VERSION_NOT_CURRENT_OR_REQUIRED';
  END IF;

  -- Reuse an existing acceptance without creating a second consent/audit event.
  SELECT c.id, c.content_hash, c.consented_at
    INTO v_existing
  FROM public.user_consents AS c
  WHERE c.user_id = p_user_id
    AND c.document_id = p_document_id
    AND c.document_version_id = p_document_version_id
    AND upper(c.account_type) = 'EMPLOYEE'
    AND c.consent_status = 'ACCEPTED'
    AND c.content_hash = v_locked_version.content_hash
  ORDER BY c.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'consent_id', v_existing.id,
      'document_id', p_document_id,
      'document_version_id', p_document_version_id,
      'content_hash', v_existing.content_hash,
      'consented_at', v_existing.consented_at,
      'already_accepted', true
    );
  END IF;

  v_now := clock_timestamp();

  INSERT INTO public.user_consents(
    user_id, account_type, document_id, document_version_id,
    agreement_id, consent_status, ip_address, user_agent, device_info,
    session_id, content_hash, source
  )
  VALUES(
    p_user_id, 'EMPLOYEE', p_document_id, p_document_version_id,
    NULL, 'ACCEPTED', p_ip_address, p_user_agent,
    coalesce(p_device_info, '{}'::jsonb), p_session_id,
    v_locked_version.content_hash, 'EMPLOYEE_ONBOARDING'
  )
  RETURNING id INTO v_consent_id;

  v_integrity := pg_catalog.encode(
    extensions.digest(
      convert_to(
        p_user_id::text || ':' || v_consent_id::text || ':' ||
        p_document_version_id::text || ':' ||
        v_locked_version.content_hash || ':' || v_now::text,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  INSERT INTO public.consent_audit_log(
    user_id, account_type, document_id, document_version_id,
    agreement_id, consent_id, event_type, consent_status, content_hash,
    ip_address, user_agent, device_info, session_id, actor_user_id,
    integrity_hash, event_at, metadata
  )
  VALUES(
    p_user_id, 'EMPLOYEE', p_document_id, p_document_version_id,
    NULL, v_consent_id, 'CONSENT_RECORDED', 'ACCEPTED',
    v_locked_version.content_hash, p_ip_address, p_user_agent,
    coalesce(p_device_info, '{}'::jsonb), p_session_id, p_user_id,
    v_integrity, v_now,
    jsonb_build_object('source', 'EMPLOYEE_ONBOARDING', 'idempotent', true)
  );

  RETURN jsonb_build_object(
    'consent_id', v_consent_id,
    'document_id', p_document_id,
    'document_version_id', p_document_version_id,
    'content_hash', v_locked_version.content_hash,
    'consented_at', v_now,
    'already_accepted', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) FROM anon;
REVOKE ALL ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.record_employee_legal_consent_idempotent(
  uuid, uuid, uuid, uuid, text, text, jsonb, text
) TO service_role;
