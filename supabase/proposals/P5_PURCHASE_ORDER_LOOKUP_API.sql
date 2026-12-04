BEGIN;

CREATE OR REPLACE FUNCTION public.list_purchase_order_lookups_backend(
  p_tenant_id character varying,
  p_business_id uuid,
  p_branch_id character varying DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_products jsonb;
  v_warehouses jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF p_tenant_id IS NULL OR length(trim(p_tenant_id)) = 0 OR length(p_tenant_id) > 160 OR p_business_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_PURCHASE_ORDER_LOOKUP';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b
     WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id AND b.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'BUSINESS_INVALID';
  END IF;

  IF p_branch_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.branches br
     WHERE br.id = p_branch_id AND br.tenant_id = p_tenant_id
       AND br.business_id = p_business_id AND br.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'BRANCH_INVALID';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_memberships m
     WHERE m.user_id = v_user
       AND m.tenant_id = p_tenant_id
       AND m.business_id = p_business_id
       AND m.status = 'ACTIVE'
       AND (m.branch_id IS NULL OR m.branch_id = p_branch_id)
  ) THEN
    RAISE EXCEPTION 'PURCHASE_ORDER_READ_FORBIDDEN';
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'name_ar', i.name_ar,
        'sku', i.sku,
        'item_type', i.item_type,
        'branch_id', i.branch_id
      ) ORDER BY i.name_ar, i.id
    ),
    '[]'::jsonb
  )
  INTO v_products
  FROM (
    SELECT ci.id, ci.name_ar, ci.sku, ci.item_type, ci.branch_id
      FROM public.catalog_items ci
     WHERE ci.tenant_id = p_tenant_id
       AND ci.business_id = p_business_id
       AND ci.status = 'ACTIVE'
       AND (p_branch_id IS NULL OR ci.branch_id IS NULL OR ci.branch_id = p_branch_id)
     ORDER BY ci.name_ar, ci.id
     LIMIT 300
  ) i;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', w.id,
        'name', w.name,
        'code', w.code,
        'branch_id', w.branch_id
      ) ORDER BY w.name, w.id
    ),
    '[]'::jsonb
  )
  INTO v_warehouses
  FROM (
    SELECT wh.id, wh.name, wh.code, wh.branch_id
      FROM public.warehouses wh
     WHERE wh.tenant_id = p_tenant_id
       AND wh.business_id = p_business_id
       AND wh.status = 'ACTIVE'
       AND (p_branch_id IS NULL OR wh.branch_id = p_branch_id)
     ORDER BY wh.name, wh.id
     LIMIT 100
  ) w;

  RETURN jsonb_build_object(
    'success', true,
    'products', v_products,
    'warehouses', v_warehouses
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.list_purchase_order_lookups_backend(character varying, uuid, character varying)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.list_purchase_order_lookups_backend(character varying, uuid, character varying)
  TO authenticated;

COMMIT;
