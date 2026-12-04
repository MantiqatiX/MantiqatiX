-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P5: immutable purchase-order line creation + quantity-bounded receiving.
-- This is additive to the live ERP schema inspected on 2026-12-04.
-- Do not apply until the complete 328-entry Production migration history is
-- reconciled, an isolated staging branch is approved, and PostgreSQL tests pass.

CREATE TABLE IF NOT EXISTS public.erp_purchase_order_items (
  id character varying PRIMARY KEY,
  tenant_id character varying NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  purchase_order_id character varying NOT NULL REFERENCES public.erp_purchase_orders(id) ON DELETE RESTRICT,
  line_number integer NOT NULL,
  product_id uuid NOT NULL REFERENCES public.catalog_items(id) ON DELETE RESTRICT,
  product_name_snapshot text NOT NULL,
  sku_snapshot character varying,
  ordered_quantity numeric NOT NULL,
  received_quantity numeric NOT NULL DEFAULT 0,
  unit_cost numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT erp_purchase_order_items_line_number_check CHECK (line_number BETWEEN 1 AND 10000),
  CONSTRAINT erp_purchase_order_items_ordered_quantity_check CHECK (ordered_quantity > 0),
  CONSTRAINT erp_purchase_order_items_received_quantity_check CHECK (received_quantity >= 0 AND received_quantity <= ordered_quantity),
  CONSTRAINT erp_purchase_order_items_unit_cost_check CHECK (unit_cost >= 0),
  CONSTRAINT erp_purchase_order_items_purchase_order_line_key UNIQUE (purchase_order_id, line_number)
);

ALTER TABLE public.erp_purchase_receipts
  ADD COLUMN IF NOT EXISTS purchase_order_item_id character varying;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'erp_purchase_receipts_purchase_order_item_id_fkey'
      AND conrelid = 'public.erp_purchase_receipts'::regclass
  ) THEN
    ALTER TABLE public.erp_purchase_receipts
      ADD CONSTRAINT erp_purchase_receipts_purchase_order_item_id_fkey
      FOREIGN KEY (purchase_order_item_id)
      REFERENCES public.erp_purchase_order_items(id)
      ON DELETE RESTRICT;
  END IF;
END;
$migration$;

CREATE INDEX IF NOT EXISTS idx_erp_purchase_order_items_scope
  ON public.erp_purchase_order_items (tenant_id, business_id, purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_order_items_product
  ON public.erp_purchase_order_items (tenant_id, business_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_receipts_purchase_order_item
  ON public.erp_purchase_receipts (purchase_order_item_id)
  WHERE purchase_order_item_id IS NOT NULL;

ALTER TABLE public.erp_purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchase_order_items FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.erp_purchase_order_items FROM PUBLIC, anon, authenticated, service_role;

-- Purchase-order lines are append-only after creation. A draft PO can receive
-- new lines; existing lines cannot be edited or deleted by this API.
CREATE OR REPLACE FUNCTION public.add_purchase_order_item_backend(
  p_id character varying,
  p_tenant_id character varying,
  p_business_id uuid,
  p_purchase_order_id character varying,
  p_line_number integer,
  p_product_id uuid,
  p_ordered_quantity numeric,
  p_unit_cost numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_po public.erp_purchase_orders%ROWTYPE;
  v_item public.erp_purchase_order_items%ROWTYPE;
  v_existing public.erp_purchase_order_items%ROWTYPE;
  v_product public.catalog_items%ROWTYPE;
  v_role text;
  v_subtotal numeric;
  v_total numeric;
  v_inserted boolean := false;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF coalesce(length(trim(p_id)), 0) < 8 OR length(trim(p_id)) > 120
     OR coalesce(length(trim(p_tenant_id)), 0) = 0
     OR p_business_id IS NULL
     OR coalesce(length(trim(p_purchase_order_id)), 0) = 0
     OR p_line_number IS NULL OR p_line_number NOT BETWEEN 1 AND 10000
     OR p_product_id IS NULL
     OR p_ordered_quantity IS NULL
     OR p_ordered_quantity::text IN ('NaN', 'Infinity', '-Infinity')
     OR p_ordered_quantity <= 0 OR p_ordered_quantity > 1000000000
     OR p_unit_cost IS NULL
     OR p_unit_cost::text IN ('NaN', 'Infinity', '-Infinity')
     OR p_unit_cost < 0 OR p_unit_cost > 1000000000000 THEN
    RAISE EXCEPTION 'INVALID_PURCHASE_ORDER_ITEM';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b
     WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id AND b.status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'BUSINESS_INVALID'; END IF;

  SELECT po.* INTO v_po
    FROM public.erp_purchase_orders po
   WHERE po.id = p_purchase_order_id
     AND po.tenant_id = p_tenant_id
     AND po.business_id = p_business_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_INVALID'; END IF;

  SELECT m.role INTO v_role
    FROM public.user_memberships m
   WHERE m.user_id = v_user
     AND m.tenant_id = p_tenant_id
     AND m.business_id = p_business_id
     AND m.status = 'ACTIVE'
     AND (m.branch_id IS NULL OR m.branch_id = v_po.branch_id)
     AND upper(m.role) IN ('OWNER','BUSINESS_OWNER','ADMIN','MANAGER','FINANCE','ACCOUNTANT','FINANCE_MANAGER')
   ORDER BY CASE WHEN m.branch_id = v_po.branch_id THEN 0 ELSE 1 END
   LIMIT 1;
  IF v_role IS NULL THEN RAISE EXCEPTION 'PURCHASE_ORDER_MANAGEMENT_ROLE_REQUIRED'; END IF;

  SELECT poi.* INTO v_existing
    FROM public.erp_purchase_order_items poi
   WHERE poi.purchase_order_id = p_purchase_order_id
     AND poi.line_number = p_line_number
   FOR UPDATE;
  IF FOUND THEN
    IF v_existing.id <> trim(p_id)
       OR v_existing.tenant_id <> p_tenant_id
       OR v_existing.business_id <> p_business_id
       OR v_existing.product_id <> p_product_id
       OR v_existing.ordered_quantity <> p_ordered_quantity
       OR v_existing.unit_cost <> p_unit_cost THEN
      RAISE EXCEPTION 'PURCHASE_ORDER_LINE_NUMBER_IN_USE';
    END IF;
    RETURN jsonb_build_object('success', true, 'idempotent', true, 'item', to_jsonb(v_existing), 'total_amount', v_po.total_amount);
  END IF;
  IF v_po.status <> 'DRAFT' THEN RAISE EXCEPTION 'PURCHASE_ORDER_NOT_EDITABLE'; END IF;

  SELECT ci.* INTO v_product
    FROM public.catalog_items ci
   WHERE ci.id = p_product_id
     AND ci.tenant_id = p_tenant_id
     AND ci.business_id = p_business_id
     AND ci.status = 'ACTIVE'
     AND (ci.branch_id IS NULL OR ci.branch_id = v_po.branch_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_PRODUCT_INVALID'; END IF;

  INSERT INTO public.erp_purchase_order_items (
    id, tenant_id, business_id, purchase_order_id, line_number,
    product_id, product_name_snapshot, sku_snapshot,
    ordered_quantity, received_quantity, unit_cost
  ) VALUES (
    trim(p_id), p_tenant_id, p_business_id, p_purchase_order_id, p_line_number,
    p_product_id, v_product.name_ar, v_product.sku,
    p_ordered_quantity, 0, p_unit_cost
  )
  ON CONFLICT (purchase_order_id, line_number) DO NOTHING
  RETURNING * INTO v_item;

  IF FOUND THEN
    v_inserted := true;
  ELSE
    SELECT poi.* INTO v_existing
      FROM public.erp_purchase_order_items poi
     WHERE poi.purchase_order_id = p_purchase_order_id
       AND poi.line_number = p_line_number
     FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_ITEM_IDEMPOTENCY_RACE'; END IF;
    IF v_existing.id <> trim(p_id)
       OR v_existing.tenant_id <> p_tenant_id
       OR v_existing.business_id <> p_business_id
       OR v_existing.product_id <> p_product_id
       OR v_existing.ordered_quantity <> p_ordered_quantity
       OR v_existing.unit_cost <> p_unit_cost THEN
      RAISE EXCEPTION 'PURCHASE_ORDER_LINE_NUMBER_IN_USE';
    END IF;
    v_item := v_existing;
  END IF;

  SELECT coalesce(sum(poi.ordered_quantity * poi.unit_cost), 0)
    INTO v_subtotal
    FROM public.erp_purchase_order_items poi
   WHERE poi.purchase_order_id = p_purchase_order_id
     AND poi.tenant_id = p_tenant_id
     AND poi.business_id = p_business_id;
  v_total := round(v_subtotal + v_po.tax_amount - v_po.discount_amount, 2);
  IF v_total < 0 THEN RAISE EXCEPTION 'PURCHASE_ORDER_DISCOUNT_EXCEEDS_TOTAL'; END IF;

  UPDATE public.erp_purchase_orders
     SET total_amount = v_total, updated_at = now()
   WHERE id = p_purchase_order_id
     AND tenant_id = p_tenant_id
     AND business_id = p_business_id;

  IF v_inserted THEN
    INSERT INTO public.erp_purchase_order_events (
      tenant_id, business_id, branch_id, purchase_order_id, actor_user_id,
      event_type, before_status, after_status, event_data
    ) VALUES (
      p_tenant_id, p_business_id, v_po.branch_id, p_purchase_order_id, v_user,
      'PO_LINE_ADDED', v_po.status, v_po.status,
      jsonb_build_object('line_id', v_item.id, 'line_number', v_item.line_number,
        'product_id', v_item.product_id, 'ordered_quantity', v_item.ordered_quantity, 'unit_cost', v_item.unit_cost)
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'idempotent', NOT v_inserted,
    'item', to_jsonb(v_item),
    'subtotal', v_subtotal,
    'total_amount', v_total
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.receive_purchase_order_item_backend(
  p_id character varying,
  p_tenant_id character varying,
  p_business_id uuid,
  p_purchase_order_id character varying,
  p_purchase_order_item_id character varying,
  p_receipt_number character varying,
  p_warehouse_id character varying,
  p_product_id uuid,
  p_received_quantity numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_po public.erp_purchase_orders%ROWTYPE;
  v_item public.erp_purchase_order_items%ROWTYPE;
  v_existing public.erp_purchase_receipts%ROWTYPE;
  v_receipt public.erp_purchase_receipts%ROWTYPE;
  v_balance public.stock_balances%ROWTYPE;
  v_transaction public.inventory_transactions%ROWTYPE;
  v_branch character varying;
  v_role text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF coalesce(length(trim(p_id)), 0) < 8 OR length(trim(p_id)) > 120
     OR coalesce(length(trim(p_tenant_id)), 0) = 0
     OR p_business_id IS NULL
     OR coalesce(length(trim(p_purchase_order_id)), 0) = 0
     OR coalesce(length(trim(p_purchase_order_item_id)), 0) = 0
     OR coalesce(length(trim(p_receipt_number)), 0) = 0 OR length(trim(p_receipt_number)) > 120
     OR coalesce(length(trim(p_warehouse_id)), 0) = 0
     OR p_product_id IS NULL
     OR p_received_quantity IS NULL
     OR p_received_quantity::text IN ('NaN', 'Infinity', '-Infinity')
     OR p_received_quantity <= 0 OR p_received_quantity > 1000000000 THEN
    RAISE EXCEPTION 'INVALID_RECEIPT_INPUT';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b
     WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id AND b.status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'BUSINESS_INVALID'; END IF;

  SELECT po.* INTO v_po
    FROM public.erp_purchase_orders po
   WHERE po.id = p_purchase_order_id
     AND po.tenant_id = p_tenant_id
     AND po.business_id = p_business_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_INVALID'; END IF;
  IF v_po.status NOT IN ('APPROVED', 'POSTED') THEN RAISE EXCEPTION 'PURCHASE_ORDER_NOT_APPROVED'; END IF;

  SELECT w.branch_id INTO v_branch
    FROM public.warehouses w
   WHERE w.id = p_warehouse_id
     AND w.tenant_id = p_tenant_id
     AND w.business_id = p_business_id
     AND w.status = 'ACTIVE'
     AND (v_po.branch_id IS NULL OR w.branch_id = v_po.branch_id)
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'WAREHOUSE_INVALID'; END IF;

  SELECT m.role INTO v_role
    FROM public.user_memberships m
   WHERE m.user_id = v_user
     AND m.tenant_id = p_tenant_id
     AND m.business_id = p_business_id
     AND m.status = 'ACTIVE'
     AND (m.branch_id IS NULL OR m.branch_id = v_branch)
     AND upper(m.role) IN ('OWNER','BUSINESS_OWNER','ADMIN','MANAGER','EMPLOYEE','STAFF','ACCOUNTANT','FINANCE_MANAGER','FINANCE')
   ORDER BY CASE WHEN m.branch_id = v_branch THEN 0 ELSE 1 END
   LIMIT 1;
  IF v_role IS NULL THEN RAISE EXCEPTION 'PURCHASE_RECEIVING_ROLE_REQUIRED'; END IF;

  SELECT poi.* INTO v_item
    FROM public.erp_purchase_order_items poi
   WHERE poi.id = p_purchase_order_item_id
     AND poi.tenant_id = p_tenant_id
     AND poi.business_id = p_business_id
     AND poi.purchase_order_id = p_purchase_order_id
     AND poi.product_id = p_product_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_LINE_INVALID'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.catalog_items ci
     WHERE ci.id = p_product_id
       AND ci.tenant_id = p_tenant_id
       AND ci.business_id = p_business_id
       AND ci.status = 'ACTIVE'
       AND (ci.branch_id IS NULL OR ci.branch_id::text = v_branch)
  ) THEN RAISE EXCEPTION 'PRODUCT_INVALID'; END IF;

  INSERT INTO public.erp_purchase_receipts (
    id, tenant_id, business_id, purchase_order_id, purchase_order_item_id,
    receipt_number, warehouse_id, product_id, received_quantity,
    unit_cost, status, created_by
  ) VALUES (
    trim(p_id), p_tenant_id, p_business_id, p_purchase_order_id, p_purchase_order_item_id,
    trim(p_receipt_number), p_warehouse_id, p_product_id, p_received_quantity,
    v_item.unit_cost, 'RECEIVED', v_user
  )
  ON CONFLICT (business_id, receipt_number) DO NOTHING
  RETURNING * INTO v_receipt;

  IF NOT FOUND THEN
    SELECT r.* INTO v_existing
      FROM public.erp_purchase_receipts r
     WHERE r.business_id = p_business_id
       AND r.receipt_number = trim(p_receipt_number)
     FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'RECEIPT_IDEMPOTENCY_RACE'; END IF;
    IF v_existing.tenant_id <> p_tenant_id
       OR v_existing.purchase_order_id <> p_purchase_order_id
       OR v_existing.purchase_order_item_id IS DISTINCT FROM p_purchase_order_item_id
       OR v_existing.warehouse_id <> p_warehouse_id
       OR v_existing.product_id <> p_product_id
       OR v_existing.received_quantity <> p_received_quantity
       OR v_existing.unit_cost <> v_item.unit_cost
       OR v_existing.status <> 'RECEIVED' THEN
      RAISE EXCEPTION 'RECEIPT_NUMBER_IN_USE';
    END IF;

    SELECT sb.* INTO v_balance
      FROM public.stock_balances sb
     WHERE sb.tenant_id = p_tenant_id
       AND sb.business_id = p_business_id
       AND sb.warehouse_id = p_warehouse_id
       AND sb.product_id = p_product_id;
    RETURN jsonb_build_object(
      'success', true, 'idempotent', true,
      'receipt', to_jsonb(v_existing),
      'balance', CASE WHEN v_balance.id IS NULL THEN NULL ELSE to_jsonb(v_balance) END
    );
  END IF;

  UPDATE public.erp_purchase_order_items
     SET received_quantity = received_quantity + p_received_quantity,
         updated_at = now()
   WHERE id = p_purchase_order_item_id
     AND received_quantity + p_received_quantity <= ordered_quantity
  RETURNING * INTO v_item;
  IF NOT FOUND THEN RAISE EXCEPTION 'PURCHASE_ORDER_OVER_RECEIVED'; END IF;

  INSERT INTO public.stock_balances (
    id, tenant_id, business_id, branch_id, warehouse_id, product_id,
    quantity_on_hand, quantity_reserved
  ) VALUES (
    'sb-' || gen_random_uuid()::text,
    p_tenant_id, p_business_id, v_branch, p_warehouse_id, p_product_id,
    p_received_quantity, 0
  )
  ON CONFLICT (warehouse_id, product_id)
  DO UPDATE SET
    quantity_on_hand = public.stock_balances.quantity_on_hand + EXCLUDED.quantity_on_hand,
    updated_at = now()
  WHERE public.stock_balances.tenant_id = EXCLUDED.tenant_id
    AND public.stock_balances.business_id = EXCLUDED.business_id
    AND public.stock_balances.branch_id IS NOT DISTINCT FROM EXCLUDED.branch_id
  RETURNING * INTO v_balance;
  IF NOT FOUND THEN RAISE EXCEPTION 'STOCK_BALANCE_SCOPE_MISMATCH'; END IF;

  INSERT INTO public.inventory_transactions (
    id, tenant_id, business_id, branch_id, warehouse_id, product_id,
    transaction_type, quantity, unit_cost, reference_id, created_by
  ) VALUES (
    'it-' || gen_random_uuid()::text,
    p_tenant_id, p_business_id, v_branch, p_warehouse_id, p_product_id,
    'PURCHASE_RECEIPT', p_received_quantity, v_item.unit_cost, v_receipt.id, v_user
  ) RETURNING * INTO v_transaction;

  INSERT INTO public.erp_purchase_order_events (
    tenant_id, business_id, branch_id, purchase_order_id, actor_user_id,
    event_type, before_status, after_status, event_data
  ) VALUES (
    p_tenant_id, p_business_id, v_branch, p_purchase_order_id, v_user,
    'PO_RECEIVED', v_po.status, v_po.status,
    jsonb_build_object('receipt_id', v_receipt.id, 'line_id', v_item.id,
      'product_id', p_product_id, 'received_quantity', p_received_quantity, 'unit_cost', v_item.unit_cost)
  );

  RETURN jsonb_build_object(
    'success', true, 'idempotent', false,
    'receipt', to_jsonb(v_receipt),
    'purchase_order_item', to_jsonb(v_item),
    'balance', to_jsonb(v_balance),
    'transaction', to_jsonb(v_transaction)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.add_purchase_order_item_backend(
  character varying, character varying, uuid, character varying, integer, uuid, numeric, numeric
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.add_purchase_order_item_backend(
  character varying, character varying, uuid, character varying, integer, uuid, numeric, numeric
) TO authenticated;

REVOKE ALL ON FUNCTION public.receive_purchase_order_item_backend(
  character varying, character varying, uuid, character varying, character varying,
  character varying, character varying, uuid, numeric
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.receive_purchase_order_item_backend(
  character varying, character varying, uuid, character varying, character varying,
  character varying, character varying, uuid, numeric
) TO authenticated;
