-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P5: secure purchase-order creation and status transitions.
-- The live RPCs were SECURITY DEFINER but only executable by postgres; the
-- original create function trusted p_total_amount and admitted employee roles,
-- while status transitions did not require persisted PO lines.
-- Apply only with P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql after staging tests.

-- p_total_amount is retained for signature compatibility but ignored.
CREATE OR REPLACE FUNCTION public.create_purchase_order_backend(
  p_id character varying, p_tenant_id character varying, p_business_id uuid,
  p_branch_id character varying, p_order_number character varying,
  p_supplier_id character varying, p_total_amount numeric,
  p_tax_amount numeric, p_discount_amount numeric, p_reason text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_role text;
  v_existing public.erp_purchase_orders%ROWTYPE;
  v_created public.erp_purchase_orders%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF coalesce(length(trim(p_id)), 0) < 8 OR length(trim(p_id)) > 120
     OR coalesce(length(trim(p_tenant_id)), 0) = 0 OR p_business_id IS NULL
     OR coalesce(length(trim(p_order_number)), 0) = 0 OR length(trim(p_order_number)) > 120
     OR coalesce(length(trim(p_supplier_id)), 0) = 0 OR length(trim(p_supplier_id)) > 120
     OR p_tax_amount IS NULL OR p_tax_amount::text IN ('NaN','Infinity','-Infinity')
     OR p_tax_amount < 0 OR p_tax_amount > 1000000000000
     OR p_discount_amount IS NULL OR p_discount_amount::text IN ('NaN','Infinity','-Infinity')
     OR p_discount_amount < 0 OR p_discount_amount > 1000000000000
     OR length(trim(coalesce(p_reason, ''))) > 1500 THEN
    RAISE EXCEPTION 'INVALID_PURCHASE_ORDER';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id AND b.status = 'ACTIVE')
  THEN RAISE EXCEPTION 'BUSINESS_INVALID'; END IF;
  IF p_branch_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.branches br WHERE br.id = p_branch_id
      AND br.tenant_id = p_tenant_id AND br.business_id = p_business_id AND br.status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'BRANCH_INVALID'; END IF;
  SELECT m.role INTO v_role FROM public.user_memberships m
   WHERE m.user_id = v_user AND m.tenant_id = p_tenant_id
     AND m.business_id = p_business_id AND m.status = 'ACTIVE'
     AND (m.branch_id IS NULL OR m.branch_id = p_branch_id)
     AND upper(m.role) IN ('OWNER','BUSINESS_OWNER','ADMIN','MANAGER','FINANCE','ACCOUNTANT','FINANCE_MANAGER')
   ORDER BY CASE WHEN m.branch_id = p_branch_id THEN 0 ELSE 1 END LIMIT 1;
  IF v_role IS NULL THEN RAISE EXCEPTION 'PURCHASE_ORDER_ROLE_REQUIRED'; END IF;
  SELECT po.* INTO v_existing FROM public.erp_purchase_orders po WHERE po.id = trim(p_id) FOR UPDATE;
  IF FOUND THEN
    IF v_existing.tenant_id <> p_tenant_id OR v_existing.business_id <> p_business_id
       OR v_existing.branch_id IS DISTINCT FROM p_branch_id
       OR v_existing.order_number <> trim(p_order_number)
       OR v_existing.supplier_id <> trim(p_supplier_id)
       OR v_existing.tax_amount <> p_tax_amount OR v_existing.discount_amount <> p_discount_amount
       OR v_existing.reason IS DISTINCT FROM nullif(trim(coalesce(p_reason, '')), '')
    THEN RAISE EXCEPTION 'PURCHASE_ORDER_IDEMPOTENCY_CONFLICT'; END IF;
    RETURN jsonb_build_object('success', true, 'idempotent', true, 'order', to_jsonb(v_existing));
  END IF;
  IF EXISTS (SELECT 1 FROM public.erp_purchase_orders po
    WHERE po.business_id = p_business_id AND po.order_number = trim(p_order_number))
  THEN RAISE EXCEPTION 'PURCHASE_ORDER_NUMBER_IN_USE'; END IF;
  BEGIN
    INSERT INTO public.erp_purchase_orders (
      id, tenant_id, business_id, branch_id, order_number, supplier_id,
      total_amount, tax_amount, discount_amount, status, reason, created_by
    ) VALUES (
      trim(p_id), p_tenant_id, p_business_id, p_branch_id, trim(p_order_number), trim(p_supplier_id),
      0, p_tax_amount, p_discount_amount, 'DRAFT', nullif(trim(coalesce(p_reason, '')), ''), v_user
    ) RETURNING * INTO v_created;
  EXCEPTION WHEN unique_violation THEN
    SELECT po.* INTO v_existing FROM public.erp_purchase_orders po WHERE po.id = trim(p_id) FOR UPDATE;
    IF FOUND THEN
      IF v_existing.tenant_id <> p_tenant_id OR v_existing.business_id <> p_business_id
         OR v_existing.branch_id IS DISTINCT FROM p_branch_id
         OR v_existing.order_number <> trim(p_order_number)
         OR v_existing.supplier_id <> trim(p_supplier_id)
         OR v_existing.tax_amount <> p_tax_amount OR v_existing.discount_amount <> p_discount_amount
         OR v_existing.reason IS DISTINCT FROM nullif(trim(coalesce(p_reason, '')), '')
      THEN RAISE EXCEPTION 'PURCHASE_ORDER_IDEMPOTENCY_CONFLICT'; END IF;
      RETURN jsonb_build_object('success', true, 'idempotent', true, 'order', to_jsonb(v_existing));
    END IF;
    RAISE EXCEPTION 'PURCHASE_ORDER_NUMBER_IN_USE';
  END;
  INSERT INTO public.erp_purchase_order_events (
    tenant_id, business_id, branch_id, purchase_order_id, actor_user_id,
    event_type, before_status, after_status, event_data
  ) VALUES (
    p_tenant_id, p_business_id, p_branch_id, v_created.id, v_user,
    'PO_CREATED', NULL, 'DRAFT', jsonb_build_object('order_number', v_created.order_number, 'supplier_id', v_created.supplier_id)
  );
  RETURN jsonb_build_object('success', true, 'idempotent', false, 'order', to_jsonb(v_created));
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_purchase_order_status_backend(
  p_order_id character varying, p_target_status character varying
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_role text;
  v_po public.erp_purchase_orders%ROWTYPE;
  v_line_count integer;
  v_subtotal numeric;
  v_total numeric;
  v_next_status character varying;
  v_before_status character varying;
  v_target text := upper(trim(coalesce(p_target_status, '')));
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF coalesce(length(trim(p_order_id)), 0) = 0 OR v_target NOT IN ('SUBMITTED','APPROVED')
  THEN RAISE EXCEPTION 'INVALID_PURCHASE_ORDER_STATUS'; END IF;
  SELECT po.* INTO v_po FROM public.erp_purchase_orders po WHERE po.id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_NOT_FOUND'; END IF;
  v_before_status := v_po.status;
  IF NOT EXISTS (SELECT 1 FROM public.businesses b
    WHERE b.id = v_po.business_id AND b.tenant_id = v_po.tenant_id AND b.status = 'ACTIVE')
  THEN RAISE EXCEPTION 'BUSINESS_INVALID'; END IF;
  SELECT m.role INTO v_role FROM public.user_memberships m
   WHERE m.user_id = v_user AND m.tenant_id = v_po.tenant_id
     AND m.business_id = v_po.business_id AND m.status = 'ACTIVE'
     AND (m.branch_id IS NULL OR m.branch_id = v_po.branch_id)
   ORDER BY CASE WHEN m.branch_id = v_po.branch_id THEN 0 ELSE 1 END LIMIT 1;
  IF v_role IS NULL THEN RAISE EXCEPTION 'PURCHASE_ORDER_ROLE_REQUIRED'; END IF;
  IF v_target = 'SUBMITTED' AND v_po.status = 'DRAFT'
     AND upper(v_role) IN ('OWNER','BUSINESS_OWNER','ADMIN','MANAGER','FINANCE','ACCOUNTANT','FINANCE_MANAGER') THEN
    SELECT count(*), coalesce(sum(poi.ordered_quantity * poi.unit_cost), 0)
      INTO v_line_count, v_subtotal FROM public.erp_purchase_order_items poi
     WHERE poi.purchase_order_id = v_po.id AND poi.tenant_id = v_po.tenant_id AND poi.business_id = v_po.business_id;
    IF v_line_count = 0 THEN RAISE EXCEPTION 'PURCHASE_ORDER_LINES_REQUIRED'; END IF;
    v_total := round(v_subtotal + v_po.tax_amount - v_po.discount_amount, 2);
    IF v_total < 0 THEN RAISE EXCEPTION 'PURCHASE_ORDER_TOTAL_MISMATCH'; END IF;
    v_next_status := CASE WHEN v_total > 5000 THEN 'PENDING_APPROVAL' ELSE 'SUBMITTED' END;
    UPDATE public.erp_purchase_orders SET total_amount = v_total, status = v_next_status, updated_at = now()
     WHERE id = v_po.id RETURNING * INTO v_po;
  ELSIF v_target = 'APPROVED' AND v_po.status IN ('SUBMITTED','PENDING_APPROVAL')
        AND upper(v_role) IN ('OWNER','BUSINESS_OWNER','ADMIN') THEN
    SELECT count(*), coalesce(sum(poi.ordered_quantity * poi.unit_cost), 0)
      INTO v_line_count, v_subtotal FROM public.erp_purchase_order_items poi
     WHERE poi.purchase_order_id = v_po.id AND poi.tenant_id = v_po.tenant_id AND poi.business_id = v_po.business_id;
    IF v_line_count = 0 THEN RAISE EXCEPTION 'PURCHASE_ORDER_LINES_REQUIRED'; END IF;
    v_total := round(v_subtotal + v_po.tax_amount - v_po.discount_amount, 2);
    IF v_total < 0 THEN RAISE EXCEPTION 'PURCHASE_ORDER_TOTAL_MISMATCH'; END IF;
    v_next_status := 'APPROVED';
    UPDATE public.erp_purchase_orders SET total_amount = v_total, status = v_next_status, updated_at = now()
     WHERE id = v_po.id RETURNING * INTO v_po;
  ELSE
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION';
  END IF;
  INSERT INTO public.erp_purchase_order_events (
    tenant_id, business_id, branch_id, purchase_order_id, actor_user_id,
    event_type, before_status, after_status, event_data
  ) VALUES (
    v_po.tenant_id, v_po.business_id, v_po.branch_id, v_po.id, v_user,
    CASE WHEN v_target = 'SUBMITTED' THEN 'PO_SUBMITTED' ELSE 'PO_APPROVED' END,
    v_before_status, v_po.status, jsonb_build_object('total_amount', v_po.total_amount)
  );
  RETURN jsonb_build_object('success', true, 'order', to_jsonb(v_po));
END;
$function$;

REVOKE ALL ON FUNCTION public.create_purchase_order_backend(
  character varying, character varying, uuid, character varying, character varying,
  character varying, numeric, numeric, numeric, text
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_purchase_order_backend(
  character varying, character varying, uuid, character varying, character varying,
  character varying, numeric, numeric, numeric, text
) TO authenticated;
REVOKE ALL ON FUNCTION public.update_purchase_order_status_backend(character varying, character varying)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.update_purchase_order_status_backend(character varying, character varying)
  TO authenticated;
