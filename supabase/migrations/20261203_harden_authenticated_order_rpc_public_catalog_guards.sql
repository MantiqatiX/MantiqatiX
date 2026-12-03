CREATE OR REPLACE FUNCTION public.create_order_backend(
  p_order_id uuid,
  p_tenant_id character varying,
  p_business_id uuid,
  p_branch_id character varying,
  p_customer_id uuid,
  p_client_idempotency_key character varying,
  p_subtotal numeric,
  p_discount numeric,
  p_tax numeric,
  p_delivery_fee numeric,
  p_total_amount numeric,
  p_currency character varying,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_items_json jsonb,
  p_notes text DEFAULT NULL::text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_existing public.orders;
  v_settings public.catalog_business_settings;
  v_business public.businesses;
  v_currency varchar;
  v_subtotal numeric := 0;
  v_tax numeric := 0;
  v_total numeric := 0;
  v_delivery numeric := 0;
  v_discount numeric := 0;
  v_snapshot jsonb := '[]'::jsonb;
  v_item jsonb;
  v_ci public.catalog_items;
  v_price public.catalog_item_prices;
  v_opt_total numeric;
  v_opt_count integer;
  v_requested_opts integer;
  v_qty numeric;
  v_line numeric;
  v_line_tax numeric;
  v_token text;
  v_hash text;
  v_pricing_version bigint := 0;
  v_customer_member boolean := false;
  v_catalog_settings jsonb;
BEGIN
  IF p_customer_id IS NULL OR auth.uid() IS NULL OR auth.uid() <> p_customer_id THEN
    RAISE EXCEPTION 'CUSTOMER_REQUIRED';
  END IF;

  IF p_order_id IS NULL
     OR p_tenant_id IS NULL
     OR p_tenant_id = ''
     OR p_business_id IS NULL
     OR p_client_idempotency_key IS NULL
     OR length(trim(p_client_idempotency_key)) < 8
     OR length(trim(p_client_idempotency_key)) > 200 THEN
    RAISE EXCEPTION 'INVALID_ORDER_REQUEST';
  END IF;

  IF length(trim(coalesce(p_customer_name, ''))) < 2
     OR length(trim(coalesce(p_customer_name, ''))) > 180
     OR length(trim(coalesce(p_customer_phone, ''))) < 6
     OR length(trim(coalesce(p_customer_phone, ''))) > 40
     OR length(trim(coalesce(p_delivery_address, ''))) < 4
     OR length(trim(coalesce(p_delivery_address, ''))) > 600
     OR length(trim(coalesce(p_notes, ''))) > 1500 THEN
    RAISE EXCEPTION 'INVALID_CUSTOMER_DETAILS';
  END IF;

  IF p_branch_id IS NULL OR trim(p_branch_id) = '' THEN
    RAISE EXCEPTION 'BRANCH_REQUIRED';
  END IF;

  IF p_items_json IS NULL
     OR jsonb_typeof(p_items_json) <> 'array'
     OR jsonb_array_length(p_items_json) = 0
     OR jsonb_array_length(p_items_json) > 100 THEN
    RAISE EXCEPTION 'INVALID_ITEMS';
  END IF;

  SELECT *
    INTO v_business
  FROM public.businesses b
  WHERE b.id = p_business_id
    AND b.tenant_id = p_tenant_id
    AND coalesce(b.status, 'ACTIVE') = 'ACTIVE';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BUSINESS_TENANT_MISMATCH';
  END IF;

  IF coalesce(v_business.settings -> 'catalog_public_enabled', 'false'::jsonb) <> 'true'::jsonb THEN
    RAISE EXCEPTION 'PUBLIC_CATALOG_NOT_PUBLISHED';
  END IF;

  v_catalog_settings := coalesce(v_business.settings -> 'bizcatalog', '{}'::jsonb);
  IF upper(coalesce(
       v_catalog_settings ->> 'operationalStatus',
       CASE WHEN lower(coalesce(v_catalog_settings ->> 'isFrozen', 'false')) = 'true'
         THEN 'FROZEN' ELSE 'ACTIVE' END
     )) <> 'ACTIVE'
     OR lower(coalesce(v_catalog_settings ->> 'isFrozen', 'false')) = 'true'
     OR lower(coalesce(v_catalog_settings ->> 'paymentStatus', '')) = 'frozen' THEN
    RAISE EXCEPTION 'BUSINESS_NOT_OPERATIONAL';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.marketing_provider_profiles pp
    WHERE pp.business_id = p_business_id
      AND pp.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'PROVIDER_NOT_AVAILABLE';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.branches br
    WHERE br.id::text = p_branch_id
      AND br.business_id = p_business_id
      AND br.tenant_id = p_tenant_id
      AND coalesce(br.status, 'ACTIVE') = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'BRANCH_BUSINESS_MISMATCH';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_memberships m
    WHERE m.user_id = p_customer_id
      AND m.tenant_id = p_tenant_id
      AND coalesce(m.status, 'ACTIVE') = 'ACTIVE'
  ) INTO v_customer_member;

  IF NOT v_customer_member AND NOT EXISTS (
    SELECT 1
    FROM public.user_memberships m
    WHERE m.user_id = p_customer_id
      AND coalesce(m.status, 'ACTIVE') = 'ACTIVE'
      AND upper(m.role) = 'CUSTOMER'
  ) THEN
    RAISE EXCEPTION 'CUSTOMER_MEMBERSHIP_REQUIRED';
  END IF;

  SELECT *
    INTO v_existing
  FROM public.orders
  WHERE tenant_id = p_tenant_id
    AND client_idempotency_key = trim(p_client_idempotency_key)
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.customer_id IS DISTINCT FROM p_customer_id
       OR v_existing.business_id IS DISTINCT FROM p_business_id
       OR v_existing.branch_id IS DISTINCT FROM p_branch_id THEN
      RAISE EXCEPTION 'IDEMPOTENCY_KEY_IN_USE';
    END IF;

    RETURN jsonb_build_object(
      'id', v_existing.id,
      'status', v_existing.status,
      'total_amount', v_existing.total_amount,
      'currency', v_existing.currency,
      'pricing_version', v_existing.pricing_version,
      'pricing_hash', v_existing.pricing_hash,
      'pricing_snapshot', v_existing.pricing_snapshot,
      'idempotent', true
    );
  END IF;

  SELECT *
    INTO v_settings
  FROM public.catalog_business_settings
  WHERE business_id = p_business_id;

  IF NOT FOUND THEN
    INSERT INTO public.catalog_business_settings (business_id, tenant_id)
    VALUES (p_business_id, p_tenant_id)
    ON CONFLICT (business_id) DO NOTHING;

    SELECT *
      INTO v_settings
    FROM public.catalog_business_settings
    WHERE business_id = p_business_id;
  END IF;

  v_currency := upper(coalesce(v_settings.currency, p_currency, 'EGP'));
  IF p_currency IS NULL OR upper(p_currency) <> v_currency THEN
    RAISE EXCEPTION 'CURRENCY_MISMATCH';
  END IF;
  v_delivery := coalesce(v_settings.delivery_fee, 0);
  IF v_delivery < 0 THEN
    RAISE EXCEPTION 'INVALID_DELIVERY_FEE';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items_json)
  LOOP
    v_token := coalesce(nullif(v_item ->> 'catalogItemId', ''), nullif(v_item ->> 'productId', ''));
    IF v_token IS NULL OR length(v_token) > 200 THEN
      RAISE EXCEPTION 'CATALOG_ITEM_REQUIRED';
    END IF;

    IF v_item ? 'selectedOptionIds'
       AND jsonb_typeof(v_item -> 'selectedOptionIds') <> 'array' THEN
      RAISE EXCEPTION 'INVALID_ITEM_OPTIONS';
    END IF;

    v_requested_opts := jsonb_array_length(coalesce(v_item -> 'selectedOptionIds', '[]'::jsonb));
    IF v_requested_opts > 20 THEN
      RAISE EXCEPTION 'TOO_MANY_ITEM_OPTIONS';
    END IF;
    -- The public catalog UI does not currently publish selectable item options.
    -- Do not accept hidden or caller-invented options through direct RPC calls.
    IF v_requested_opts > 0 THEN
      RAISE EXCEPTION 'PUBLIC_ITEM_OPTIONS_NOT_PUBLISHED';
    END IF;

    SELECT *
      INTO v_ci
    FROM public.catalog_items ci
    WHERE ci.tenant_id = p_tenant_id
      AND ci.business_id = p_business_id
      AND ci.status = 'ACTIVE'
      AND (ci.id::text = v_token OR ci.legacy_ref = v_token)
      AND (ci.branch_id IS NULL OR ci.branch_id::text = p_branch_id)
    ORDER BY (ci.branch_id IS NOT NULL) DESC
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'CATALOG_ITEM_NOT_FOUND:%', v_token;
    END IF;

    IF coalesce(v_ci.metadata #> '{catalog_public,is_available}', 'false'::jsonb) <> 'true'::jsonb THEN
      RAISE EXCEPTION 'CATALOG_ITEM_NOT_PUBLICLY_AVAILABLE:%', v_ci.id;
    END IF;

    IF coalesce(v_ci.metadata #> '{catalog_public,show_price}', 'false'::jsonb) <> 'true'::jsonb THEN
      RAISE EXCEPTION 'CATALOG_ITEM_PRICE_NOT_PUBLIC:%', v_ci.id;
    END IF;

    v_qty := coalesce(nullif(v_item ->> 'quantity', '')::numeric, 0);
    IF v_qty <= 0 OR v_qty > 1000 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY';
    END IF;

    SELECT *
      INTO v_price
    FROM public.catalog_item_prices cp
    WHERE cp.catalog_item_id = v_ci.id
      AND cp.tenant_id = p_tenant_id
      AND cp.status = 'ACTIVE'
      AND cp.currency = v_currency
      AND cp.effective_from <= now()
      AND (cp.effective_to IS NULL OR cp.effective_to > now())
      AND (cp.branch_id IS NULL OR cp.branch_id::text = p_branch_id)
    ORDER BY (cp.branch_id IS NOT NULL) DESC, cp.effective_from DESC, cp.version DESC
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'CATALOG_PRICE_NOT_FOUND:%', v_ci.id;
    END IF;

    SELECT coalesce(sum(o.price_delta), 0), count(o.id)
      INTO v_opt_total, v_opt_count
    FROM public.catalog_item_options o
    WHERE o.catalog_item_id = v_ci.id
      AND o.status = 'ACTIVE'
      AND o.id::text IN (
        SELECT jsonb_array_elements_text(coalesce(v_item -> 'selectedOptionIds', '[]'::jsonb))
      );

    IF v_opt_count <> v_requested_opts THEN
      RAISE EXCEPTION 'INVALID_ITEM_OPTIONS';
    END IF;

    IF v_price.unit_price < 0 OR (v_price.unit_price + v_opt_total) < 0 THEN
      RAISE EXCEPTION 'INVALID_SERVER_PRICE';
    END IF;
    v_line := round((v_price.unit_price + v_opt_total) * v_qty, 2);
    v_line_tax := CASE
      WHEN coalesce(v_settings.tax_inclusive, false) THEN 0
      ELSE round(v_line * coalesce(v_ci.tax_rate, 0) / 100, 2)
    END;

    v_subtotal := v_subtotal + v_line;
    v_tax := v_tax + v_line_tax;
    v_pricing_version := greatest(v_pricing_version, coalesce(v_price.version, 0));

    v_snapshot := v_snapshot || jsonb_build_array(jsonb_build_object(
      'catalog_item_id', v_ci.id,
      'legacy_ref', v_ci.legacy_ref,
      'name_ar', v_ci.name_ar,
      'quantity', v_qty,
      'unit_price', v_price.unit_price,
      'option_total', v_opt_total,
      'tax_rate', v_ci.tax_rate,
      'line_subtotal', v_line,
      'line_tax', v_line_tax,
      'price_version', v_price.version,
      'price_effective_from', v_price.effective_from,
      'branch_id', v_price.branch_id
    ));
  END LOOP;

  v_total := round(v_subtotal - v_discount + v_tax + v_delivery, 2);
  v_hash := encode(digest(
    v_snapshot::text || '|' || v_currency || '|' || v_total::text || '|' ||
    v_delivery::text || '|' || v_tax::text || '|' || v_discount::text,
    'sha256'
  ), 'hex');

  INSERT INTO public.orders (
    id, tenant_id, business_id, branch_id, customer_id, status,
    subtotal, discount, tax, delivery_fee, total_amount, currency,
    customer_name, customer_phone, delivery_address, items_json, notes,
    metadata, client_idempotency_key, pricing_version, pricing_snapshot,
    pricing_hash, pricing_authority
  ) VALUES (
    p_order_id, p_tenant_id, p_business_id, p_branch_id, p_customer_id, 'PENDING',
    v_subtotal, v_discount, v_tax, v_delivery, v_total, v_currency,
    trim(p_customer_name), trim(p_customer_phone), trim(p_delivery_address),
    v_snapshot, nullif(trim(coalesce(p_notes, '')), ''),
    jsonb_build_object(
      'source', 'MANTIQATIX_PRODUCTION_PUBLIC_CATALOG',
      'checkout', 'CASH_ON_DELIVERY',
      'pricing_server_authoritative', true,
      'pricing_authority', 'catalog_v1',
      'calculated_at', now()
    ),
    trim(p_client_idempotency_key), v_pricing_version, v_snapshot, v_hash, 'catalog_v1'
  );

  RETURN jsonb_build_object(
    'id', p_order_id,
    'status', 'PENDING',
    'subtotal', v_subtotal,
    'discount', v_discount,
    'tax', v_tax,
    'delivery_fee', v_delivery,
    'total_amount', v_total,
    'currency', v_currency,
    'pricing_version', v_pricing_version,
    'pricing_hash', v_hash,
    'pricing_snapshot', v_snapshot,
    'idempotent', false
  );
END;
$function$;
