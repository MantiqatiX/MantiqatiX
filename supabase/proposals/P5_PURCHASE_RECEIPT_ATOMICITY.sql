-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P5: atomic purchase receipt + inventory posting.
-- Production currently deploys erp-purchase-receive v4, which performs
-- balance, receipt, and inventory-transaction writes as separate REST calls.
-- This proposal makes those writes one database transaction.
-- Apply only after reconciling the complete Production migration ledger and
-- passing isolated staging concurrency, branch-scope, and rollback tests.

CREATE OR REPLACE FUNCTION public.receive_purchase_stock_backend(
  p_id character varying,
  p_tenant_id character varying,
  p_business_id uuid,
  p_purchase_order_id character varying,
  p_receipt_number character varying,
  p_warehouse_id character varying,
  p_product_id uuid,
  p_received_quantity numeric,
  p_unit_cost numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_branch character varying;
  v_role text;
  v_purchase_order public.erp_purchase_orders%ROWTYPE;
  v_existing public.erp_purchase_receipts%ROWTYPE;
  v_receipt public.erp_purchase_receipts%ROWTYPE;
  v_balance public.stock_balances%ROWTYPE;
  v_transaction public.inventory_transactions%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF coalesce(length(trim(p_id)), 0) < 8
     OR coalesce(length(trim(p_tenant_id)), 0) = 0
     OR p_business_id IS NULL
     OR coalesce(length(trim(p_purchase_order_id)), 0) = 0
     OR length(trim(p_id)) > 120
     OR coalesce(length(trim(p_receipt_number)), 0) = 0
     OR length(trim(p_receipt_number)) > 120
     OR coalesce(length(trim(p_warehouse_id)), 0) = 0
     OR p_product_id IS NULL
     OR p_received_quantity IS NULL
     OR p_received_quantity::text IN ('NaN', 'Infinity', '-Infinity')
     OR p_received_quantity <= 0
     OR p_received_quantity > 1000000000
     OR p_unit_cost IS NULL
     OR p_unit_cost::text IN ('NaN', 'Infinity', '-Infinity')
     OR p_unit_cost < 0
     OR p_unit_cost > 1000000000000 THEN
    RAISE EXCEPTION 'INVALID_RECEIPT_INPUT';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.businesses b
     WHERE b.id = p_business_id
       AND b.tenant_id = p_tenant_id
       AND b.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'BUSINESS_INVALID';
  END IF;

  SELECT w.branch_id
    INTO v_branch
    FROM public.warehouses w
   WHERE w.id = p_warehouse_id
     AND w.tenant_id = p_tenant_id
     AND w.business_id = p_business_id
     AND w.status = 'ACTIVE'
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WAREHOUSE_INVALID';
  END IF;

  SELECT m.role
    INTO v_role
    FROM public.user_memberships m
   WHERE m.user_id = v_user
     AND m.tenant_id = p_tenant_id
     AND m.business_id = p_business_id
     AND m.status = 'ACTIVE'
     AND (m.branch_id IS NULL OR m.branch_id = v_branch)
     AND upper(m.role) IN (
       'OWNER','BUSINESS_OWNER','ADMIN','MANAGER',
       'EMPLOYEE','STAFF','ACCOUNTANT','FINANCE_MANAGER','FINANCE'
     )
   ORDER BY CASE WHEN m.branch_id = v_branch THEN 0 ELSE 1 END
   LIMIT 1;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'PURCHASE_RECEIVING_ROLE_REQUIRED';
  END IF;

  SELECT po.*
    INTO v_purchase_order
    FROM public.erp_purchase_orders po
   WHERE po.id = p_purchase_order_id
     AND po.tenant_id = p_tenant_id
     AND po.business_id = p_business_id
     AND (po.branch_id IS NULL OR po.branch_id = v_branch)
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PURCHASE_ORDER_INVALID';
  END IF;

  IF v_purchase_order.status NOT IN ('APPROVED', 'POSTED') THEN
    RAISE EXCEPTION 'PURCHASE_ORDER_NOT_APPROVED';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.catalog_items ci
     WHERE ci.id = p_product_id
       AND ci.tenant_id = p_tenant_id
       AND ci.business_id = p_business_id
       AND (ci.branch_id IS NULL OR ci.branch_id::text = v_branch)
       AND ci.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'PRODUCT_INVALID';
  END IF;

  -- Receipt number is the idempotency boundary. Insert it before changing
  -- stock so concurrent retries cannot double-increment inventory.
  INSERT INTO public.erp_purchase_receipts (
    id, tenant_id, business_id, purchase_order_id, receipt_number,
    warehouse_id, product_id, received_quantity, unit_cost, status, created_by
  )
  VALUES (
    p_id, p_tenant_id, p_business_id, p_purchase_order_id, trim(p_receipt_number),
    p_warehouse_id, p_product_id, p_received_quantity, p_unit_cost, 'RECEIVED', v_user
  )
  ON CONFLICT (business_id, receipt_number) DO NOTHING
  RETURNING * INTO v_receipt;

  IF NOT FOUND THEN
    SELECT r.*
      INTO v_existing
      FROM public.erp_purchase_receipts r
     WHERE r.business_id = p_business_id
       AND r.receipt_number = trim(p_receipt_number)
     FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'RECEIPT_IDEMPOTENCY_RACE';
    END IF;

    IF v_existing.tenant_id <> p_tenant_id
       OR v_existing.purchase_order_id <> p_purchase_order_id
       OR v_existing.warehouse_id <> p_warehouse_id
       OR v_existing.product_id <> p_product_id
       OR v_existing.received_quantity <> p_received_quantity
       OR v_existing.unit_cost <> p_unit_cost
       OR v_existing.status <> 'RECEIVED' THEN
      RAISE EXCEPTION 'RECEIPT_NUMBER_IN_USE';
    END IF;

    SELECT sb.*
      INTO v_balance
      FROM public.stock_balances sb
     WHERE sb.tenant_id = p_tenant_id
       AND sb.business_id = p_business_id
       AND sb.warehouse_id = p_warehouse_id
       AND sb.product_id = p_product_id;

    RETURN jsonb_build_object(
      'success', true,
      'idempotent', true,
      'receipt', to_jsonb(v_existing),
      'balance', CASE WHEN v_balance.id IS NULL THEN NULL ELSE to_jsonb(v_balance) END
    );
  END IF;

  -- The unique warehouse/product key serializes first-stock creation and
  -- increments existing balances atomically inside this same transaction.
  INSERT INTO public.stock_balances (
    id, tenant_id, business_id, branch_id, warehouse_id, product_id,
    quantity_on_hand, quantity_reserved
  )
  VALUES (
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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'STOCK_BALANCE_SCOPE_MISMATCH';
  END IF;

  INSERT INTO public.inventory_transactions (
    id, tenant_id, business_id, branch_id, warehouse_id, product_id,
    transaction_type, quantity, unit_cost, reference_id, created_by
  )
  VALUES (
    'it-' || gen_random_uuid()::text,
    p_tenant_id, p_business_id, v_branch, p_warehouse_id, p_product_id,
    'PURCHASE_RECEIPT', p_received_quantity, p_unit_cost, v_receipt.id, v_user
  )
  RETURNING * INTO v_transaction;

  RETURN jsonb_build_object(
    'success', true,
    'idempotent', false,
    'receipt', to_jsonb(v_receipt),
    'balance', to_jsonb(v_balance),
    'transaction', to_jsonb(v_transaction)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.receive_purchase_stock_backend(
  character varying, character varying, uuid, character varying,
  character varying, character varying, uuid, numeric, numeric
) FROM PUBLIC, anon, service_role;

GRANT EXECUTE ON FUNCTION public.receive_purchase_stock_backend(
  character varying, character varying, uuid, character varying,
  character varying, character varying, uuid, numeric, numeric
) TO authenticated;
