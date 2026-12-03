CREATE OR REPLACE FUNCTION public.update_order_status_backend(
  p_order_id uuid,
  p_tenant_id character varying,
  p_user_id uuid,
  p_new_status character varying,
  p_reason text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order public.orders;
  v_role varchar;
  v_payment_status text;
  v_allowed boolean := false;
BEGIN
  IF p_user_id IS NULL OR auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'AUTH_MISMATCH';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  -- Customers may cancel only their own order. All other transitions require
  -- a current active membership whose business and branch cover this order.
  IF v_order.customer_id = p_user_id
     AND v_order.status IN ('PENDING', 'CREATED')
     AND upper(p_new_status) = 'CANCELLED' THEN
    v_allowed := true;
  END IF;

  IF NOT v_allowed THEN
    SELECT upper(m.role)
      INTO v_role
    FROM public.user_memberships m
    WHERE m.user_id = p_user_id
      AND m.tenant_id = p_tenant_id
      AND coalesce(m.status, 'ACTIVE') = 'ACTIVE'
      AND coalesce(lower(m.permissions ->> 'orders_update'), 'true') <> 'false'
      AND coalesce(lower(m.permissions ->> 'orders'), 'true') <> 'false'
      AND coalesce(lower(m.permissions ->> 'orders_read_only'), 'false') <> 'true'
      AND coalesce(lower(m.permissions #>> '{modules,ORDERS}'), 'true') <> 'false'
      AND coalesce(lower(m.permissions #>> '{modules,ORDERS,update}'), 'true') <> 'false'
      AND coalesce(lower(m.permissions #>> '{modules,ORDERS,write}'), 'true') <> 'false'
      AND (
        jsonb_typeof(m.permissions #> '{modules,ORDERS}') IS DISTINCT FROM 'array'
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(m.permissions #> '{modules,ORDERS}') AS action(value)
          WHERE lower(action.value) IN ('update', 'write', 'manage')
        )
      )
      AND (
        jsonb_typeof(m.permissions #> '{modules,ORDERS}') IS DISTINCT FROM 'object'
        OR (
          (
            (m.permissions #> '{modules,ORDERS}') ? 'update'
            OR (m.permissions #> '{modules,ORDERS}') ? 'write'
            OR (m.permissions #> '{modules,ORDERS}') ? 'manage'
          )
          AND coalesce(lower(m.permissions #>> '{modules,ORDERS,update}'), 'true') <> 'false'
          AND coalesce(lower(m.permissions #>> '{modules,ORDERS,write}'), 'true') <> 'false'
          AND coalesce(lower(m.permissions #>> '{modules,ORDERS,manage}'), 'true') <> 'false'
        )
      )
      AND (
        (
          upper(m.role) IN ('OWNER', 'ADMIN')
          AND (m.business_id IS NULL OR m.business_id = v_order.business_id)
          AND (m.branch_id IS NULL OR m.branch_id = v_order.branch_id)
        )
        OR
        (
          upper(m.role) IN (
            'MANAGER', 'STAFF', 'CASHIER', 'DRIVER',
            'BUSINESS_OWNER', 'SERVICE_PROVIDER', 'EMPLOYEE', 'BRANCH_MANAGER'
          )
          AND m.business_id = v_order.business_id
          AND (m.branch_id IS NULL OR m.branch_id = v_order.branch_id)
        )
      )
    ORDER BY
      CASE WHEN m.branch_id = v_order.branch_id THEN 0 ELSE 1 END,
      CASE WHEN m.business_id = v_order.business_id THEN 0 ELSE 1 END
    LIMIT 1;

    IF v_role IS NOT NULL THEN
      v_allowed := CASE
        WHEN v_order.status IN ('PENDING', 'CREATED')
          AND upper(p_new_status) IN ('CONFIRMED', 'CANCELLED') THEN true
        WHEN v_order.status = 'CONFIRMED'
          AND upper(p_new_status) IN ('PREPARING', 'CANCELLED') THEN true
        WHEN v_order.status = 'PREPARING'
          AND upper(p_new_status) IN ('OUT_FOR_DELIVERY', 'CANCELLED') THEN true
        WHEN v_order.status = 'OUT_FOR_DELIVERY'
          AND upper(p_new_status) = 'DELIVERED' THEN true
        ELSE false
      END;
    END IF;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'INVALID_ORDER_TRANSITION';
  END IF;

  IF upper(p_new_status) = 'CANCELLED' THEN
    SELECT pi.status
      INTO v_payment_status
    FROM public.payment_intents pi
    WHERE pi.order_id = v_order.id
      AND pi.status NOT IN ('CANCELLED', 'FAILED')
    ORDER BY pi.created_at DESC
    LIMIT 1;

    IF v_payment_status = 'SUCCEEDED' THEN
      RAISE EXCEPTION 'ORDER_PAID_REQUIRES_REFUND_BEFORE_CANCELLATION';
    END IF;
  END IF;

  UPDATE public.orders
  SET status = upper(p_new_status),
      notes = coalesce(p_reason, notes),
      updated_at = now()
  WHERE id = p_order_id;

  RETURN jsonb_build_object('id', p_order_id, 'status', upper(p_new_status));
END;
$function$;
