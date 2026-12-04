-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P5: authenticated read APIs for purchase-order headers, lines, and receipts.
-- Production denies direct anon/authenticated access to erp_purchase_orders and
-- erp_purchase_receipts; these SECURITY DEFINER RPCs provide scoped reads.

CREATE OR REPLACE FUNCTION public.list_purchase_orders_backend(
  p_tenant_id character varying, p_business_id uuid, p_branch_id character varying,
  p_limit integer DEFAULT 50, p_offset integer DEFAULT 0
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_total bigint;
  v_orders jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF coalesce(length(trim(p_tenant_id)), 0) = 0 OR p_business_id IS NULL
     OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100
     OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000
  THEN RAISE EXCEPTION 'INVALID_PURCHASE_ORDER_QUERY'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id AND b.status = 'ACTIVE')
  THEN RAISE EXCEPTION 'BUSINESS_INVALID'; END IF;
  IF p_branch_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.branches br WHERE br.id = p_branch_id
      AND br.tenant_id = p_tenant_id AND br.business_id = p_business_id AND br.status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'BRANCH_INVALID'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_memberships m
     WHERE m.user_id = v_user AND m.tenant_id = p_tenant_id
       AND m.business_id = p_business_id AND m.status = 'ACTIVE'
       AND (m.branch_id IS NULL OR m.branch_id = p_branch_id)
  ) THEN RAISE EXCEPTION 'PURCHASE_ORDER_READ_FORBIDDEN'; END IF;

  SELECT count(*) INTO v_total FROM public.erp_purchase_orders po
   WHERE po.tenant_id = p_tenant_id AND po.business_id = p_business_id
     AND (p_branch_id IS NULL OR po.branch_id = p_branch_id);
  SELECT coalesce(jsonb_agg(to_jsonb(page_row) ORDER BY page_row.created_at DESC, page_row.id DESC), '[]'::jsonb)
    INTO v_orders
    FROM (
      SELECT po.* FROM public.erp_purchase_orders po
       WHERE po.tenant_id = p_tenant_id AND po.business_id = p_business_id
         AND (p_branch_id IS NULL OR po.branch_id = p_branch_id)
       ORDER BY po.created_at DESC, po.id DESC LIMIT p_limit OFFSET p_offset
    ) page_row;
  RETURN jsonb_build_object('success', true, 'total', v_total, 'limit', p_limit, 'offset', p_offset, 'orders', v_orders);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_purchase_order_detail_backend(
  p_tenant_id character varying, p_business_id uuid, p_purchase_order_id character varying
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_po public.erp_purchase_orders%ROWTYPE;
  v_items jsonb;
  v_receipts jsonb;
  v_events jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF coalesce(length(trim(p_tenant_id)), 0) = 0 OR p_business_id IS NULL
     OR coalesce(length(trim(p_purchase_order_id)), 0) = 0
  THEN RAISE EXCEPTION 'INVALID_PURCHASE_ORDER_QUERY'; END IF;
  SELECT po.* INTO v_po FROM public.erp_purchase_orders po
   WHERE po.id = p_purchase_order_id AND po.tenant_id = p_tenant_id AND po.business_id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_NOT_FOUND'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id AND b.status = 'ACTIVE')
  THEN RAISE EXCEPTION 'BUSINESS_INVALID'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_memberships m
     WHERE m.user_id = v_user AND m.tenant_id = p_tenant_id
       AND m.business_id = p_business_id AND m.status = 'ACTIVE'
       AND (m.branch_id IS NULL OR m.branch_id = v_po.branch_id)
  ) THEN RAISE EXCEPTION 'PURCHASE_ORDER_READ_FORBIDDEN'; END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(poi) ORDER BY poi.line_number), '[]'::jsonb)
    INTO v_items FROM public.erp_purchase_order_items poi
   WHERE poi.tenant_id = p_tenant_id AND poi.business_id = p_business_id
     AND poi.purchase_order_id = p_purchase_order_id;
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb)
    INTO v_receipts FROM public.erp_purchase_receipts r
   WHERE r.tenant_id = p_tenant_id AND r.business_id = p_business_id
     AND r.purchase_order_id = p_purchase_order_id;
  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.created_at DESC, e.event_id DESC), '[]'::jsonb)
    INTO v_events FROM public.erp_purchase_order_events e
   WHERE e.tenant_id = p_tenant_id AND e.business_id = p_business_id
     AND e.purchase_order_id = p_purchase_order_id;
  RETURN jsonb_build_object('success', true, 'order', to_jsonb(v_po), 'items', v_items, 'receipts', v_receipts, 'events', v_events);
END;
$function$;

REVOKE ALL ON FUNCTION public.list_purchase_orders_backend(character varying, uuid, character varying, integer, integer)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.list_purchase_orders_backend(character varying, uuid, character varying, integer, integer)
  TO authenticated;
REVOKE ALL ON FUNCTION public.get_purchase_order_detail_backend(character varying, uuid, character varying)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_purchase_order_detail_backend(character varying, uuid, character varying)
  TO authenticated;
