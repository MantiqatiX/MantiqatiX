-- P1 subscription-trial authorization hardening proposal.
-- Do not apply to Production until the migration source history is reconciled
-- and this function is validated in an isolated PostgreSQL environment.

CREATE OR REPLACE FUNCTION public.start_business_trial_backend(
  p_business_id uuid,
  p_tier_code text,
  p_sector text,
  p_trial_days integer,
  p_idempotency_key text,
  p_actor_user_id uuid
)
RETURNS public.business_subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_subscription public.business_subscriptions;
  v_business public.businesses%rowtype;
  v_tier_code text := upper(trim(coalesce(p_tier_code, '')));
  v_sector text := upper(trim(coalesce(p_sector, '')));
  v_idempotency_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
BEGIN
  IF p_actor_user_id IS NULL OR p_business_id IS NULL THEN
    RAISE EXCEPTION 'SUBSCRIPTION_AUTH_REQUIRED';
  END IF;
  IF v_tier_code = '' OR v_sector = '' OR length(v_sector) > 64
     OR v_idempotency_key IS NULL OR length(v_idempotency_key) > 200 THEN
    RAISE EXCEPTION 'SUBSCRIPTION_INVALID_REQUEST';
  END IF;
  IF p_trial_days IS NULL OR p_trial_days < 1 OR p_trial_days > 90 THEN
    RAISE EXCEPTION 'SUBSCRIPTION_INVALID_TRIAL_DAYS';
  END IF;

  -- Serialize both repeated idempotency keys and trial creation per business.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_idempotency_key, 0)
  );

  SELECT b.* INTO v_business
  FROM public.businesses AS b
  WHERE b.id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SUBSCRIPTION_BUSINESS_NOT_FOUND';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_memberships AS m
    WHERE m.user_id = p_actor_user_id
      AND m.tenant_id = v_business.tenant_id
      AND m.business_id = p_business_id
      AND m.status = 'ACTIVE'
      AND upper(m.role) IN ('OWNER', 'BUSINESS_OWNER')
  ) THEN
    RAISE EXCEPTION 'SUBSCRIPTION_FORBIDDEN';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.subscription_tier_prices AS p
    WHERE p.tier_code = v_tier_code
      AND p.active = true
  ) THEN
    RAISE EXCEPTION 'SUBSCRIPTION_TIER_UNAVAILABLE';
  END IF;

  -- Keep the legal gate in the backend contract. It is currently disabled
  -- in Production pending the approved agreement; do not enable it here.
  PERFORM public.legal_assert_action(
    p_actor_user_id,
    'SUBSCRIPTION_ACTIVATION',
    p_business_id
  );

  SELECT s.* INTO v_subscription
  FROM public.business_subscriptions AS s
  WHERE s.idempotency_key = v_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_subscription.business_id IS DISTINCT FROM p_business_id
       OR v_subscription.created_by IS DISTINCT FROM p_actor_user_id
       OR v_subscription.tier_code IS DISTINCT FROM v_tier_code
       OR v_subscription.billing_cycle IS DISTINCT FROM 'TRIAL'
       OR v_subscription.sector IS DISTINCT FROM v_sector
       OR round(extract(epoch FROM (v_subscription.ends_at - v_subscription.starts_at)) / 86400)::integer
          IS DISTINCT FROM p_trial_days THEN
      RAISE EXCEPTION 'SUBSCRIPTION_IDEMPOTENCY_MISMATCH';
    END IF;
    RETURN v_subscription;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.business_subscriptions AS s
    WHERE s.business_id = p_business_id
      AND s.status IN ('TRIALING', 'PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE')
  ) THEN
    RAISE EXCEPTION 'SUBSCRIPTION_ALREADY_EXISTS';
  END IF;

  INSERT INTO public.business_subscriptions (
    business_id,
    tier_code,
    billing_cycle,
    status,
    sector,
    starts_at,
    ends_at,
    idempotency_key,
    created_by
  ) VALUES (
    p_business_id,
    v_tier_code,
    'TRIAL',
    'TRIALING',
    v_sector,
    now(),
    now() + pg_catalog.make_interval(days => p_trial_days),
    v_idempotency_key,
    p_actor_user_id
  )
  RETURNING * INTO v_subscription;

  RETURN v_subscription;
END;
$function$;

REVOKE ALL ON FUNCTION public.start_business_trial_backend(uuid, text, text, integer, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_business_trial_backend(uuid, text, text, integer, text, uuid)
  TO service_role;
