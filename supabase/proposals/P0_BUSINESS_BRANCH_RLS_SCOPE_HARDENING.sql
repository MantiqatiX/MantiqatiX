-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Restrict authenticated Data API reads/writes to the caller's business and branch scope.
-- Production evidence reviewed on 2026-12-04:
--   * businesses_member_select, branches_member_read, catalog_items_member_read,
--     catalog_item_prices_member_read, catalog_item_options_member_read,
--     catalog_business_settings_member_read, warehouses_member_read,
--     stock_balances_member_read and inventory_transactions_member_read
--     currently match only tenant_id + auth.uid().
--   * businesses, branches, warehouses and inventory_transactions also have
--     tenant-wide DML policies.
-- This proposal is additive: restrictive policies narrow existing permissive
-- policies without removing the public official-showcase business policy.
-- It must be reconciled with migration history and exercised on a staging DB
-- with real owner/admin/manager/employee/finance/branch-scoped test identities
-- before it is promoted to supabase/migrations or applied to Production.

CREATE OR REPLACE FUNCTION public.mnty_has_business_scope(
  p_tenant_id character varying,
  p_business_id uuid,
  p_row_branch_id character varying,
  p_allow_global_branch boolean,
  p_for_write boolean
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    public.mnty_is_registered_platform_admin()
    OR (
      auth.uid() IS NOT NULL
      AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
      AND EXISTS (
        SELECT 1
          FROM public.user_memberships AS membership
         WHERE membership.user_id = (SELECT auth.uid())
           AND membership.tenant_id = p_tenant_id
           AND membership.status = 'ACTIVE'
           AND (
             membership.business_id = p_business_id
             OR (
               membership.business_id IS NULL
               AND membership.branch_id IS NULL
               AND upper(membership.role::text) IN ('OWNER', 'ADMIN')
             )
           )
           AND (
             membership.branch_id IS NULL
             OR (
               p_row_branch_id IS NOT NULL
               AND membership.branch_id = p_row_branch_id
             )
             OR (
               p_allow_global_branch
               AND p_row_branch_id IS NULL
             )
           )
           AND (
             NOT p_for_write
             OR upper(membership.role::text) IN ('OWNER', 'BUSINESS_OWNER', 'ADMIN')
             OR (
               upper(membership.role::text) = 'MANAGER'
               AND membership.branch_id IS NOT NULL
               AND p_row_branch_id IS NOT NULL
               AND membership.branch_id = p_row_branch_id
             )
           )
      )
    );
$function$;

REVOKE ALL ON FUNCTION public.mnty_has_business_scope(character varying, uuid, character varying, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mnty_has_business_scope(character varying, uuid, character varying, boolean, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.mnty_has_business_scope(character varying, uuid, character varying, boolean, boolean) TO authenticated;

COMMENT ON FUNCTION public.mnty_has_business_scope(character varying, uuid, character varying, boolean, boolean) IS
  'Caller-scoped business/branch authorization for RLS. Uses auth.uid(), active user_memberships and the private platform-admin registry helper; SECURITY INVOKER; no client-supplied role is trusted.';

-- Businesses: preserve public official showcase reads; scope authenticated private reads.
DROP POLICY IF EXISTS mnty_businesses_scope_select ON public.businesses;
CREATE POLICY mnty_businesses_scope_select
  ON public.businesses AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (status = 'ACTIVE' AND COALESCE(settings ->> 'showcase', 'false') = 'true')
    OR public.mnty_has_business_scope(tenant_id, id, NULL, true, false)
  );

DROP POLICY IF EXISTS mnty_businesses_scope_insert ON public.businesses;
CREATE POLICY mnty_businesses_scope_insert
  ON public.businesses AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_has_business_scope(tenant_id, id, NULL, false, true));

DROP POLICY IF EXISTS mnty_businesses_scope_update ON public.businesses;
CREATE POLICY mnty_businesses_scope_update
  ON public.businesses AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, id, NULL, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, id, NULL, false, true));

DROP POLICY IF EXISTS mnty_businesses_scope_delete ON public.businesses;
CREATE POLICY mnty_businesses_scope_delete
  ON public.businesses AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, id, NULL, false, true));

-- Branches: a branch-scoped membership can only see/change its own branch.
DROP POLICY IF EXISTS mnty_branches_scope_select ON public.branches;
CREATE POLICY mnty_branches_scope_select
  ON public.branches AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, id, false, false));

DROP POLICY IF EXISTS mnty_branches_scope_insert ON public.branches;
CREATE POLICY mnty_branches_scope_insert
  ON public.branches AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, id, false, true));

DROP POLICY IF EXISTS mnty_branches_scope_update ON public.branches;
CREATE POLICY mnty_branches_scope_update
  ON public.branches AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, id, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, id, false, true));

DROP POLICY IF EXISTS mnty_branches_scope_delete ON public.branches;
CREATE POLICY mnty_branches_scope_delete
  ON public.branches AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, id, false, true));

-- Catalogue item reads: business isolation plus global-item visibility for a branch.
DROP POLICY IF EXISTS mnty_catalog_items_scope_select ON public.catalog_items;
CREATE POLICY mnty_catalog_items_scope_select
  ON public.catalog_items AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, true, false));

DROP POLICY IF EXISTS mnty_catalog_item_prices_scope_select ON public.catalog_item_prices;
CREATE POLICY mnty_catalog_item_prices_scope_select
  ON public.catalog_item_prices AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.catalog_items AS item
       WHERE item.id = catalog_item_prices.catalog_item_id
         AND item.tenant_id = catalog_item_prices.tenant_id
         AND public.mnty_has_business_scope(item.tenant_id, item.business_id, item.branch_id, true, false)
         AND public.mnty_has_business_scope(item.tenant_id, item.business_id, catalog_item_prices.branch_id, true, false)
    )
  );

DROP POLICY IF EXISTS mnty_catalog_item_options_scope_select ON public.catalog_item_options;
CREATE POLICY mnty_catalog_item_options_scope_select
  ON public.catalog_item_options AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.catalog_items AS item
       WHERE item.id = catalog_item_options.catalog_item_id
         AND item.tenant_id = catalog_item_options.tenant_id
         AND public.mnty_has_business_scope(item.tenant_id, item.business_id, item.branch_id, true, false)
    )
  );

DROP POLICY IF EXISTS mnty_catalog_business_settings_scope_select ON public.catalog_business_settings;
CREATE POLICY mnty_catalog_business_settings_scope_select
  ON public.catalog_business_settings AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, true, false));

-- Warehouses and stock are branch-scoped; global warehouses are not implicitly
-- exposed to branch-only users.
DROP POLICY IF EXISTS mnty_warehouses_scope_select ON public.warehouses;
CREATE POLICY mnty_warehouses_scope_select
  ON public.warehouses AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false));

DROP POLICY IF EXISTS mnty_warehouses_scope_insert ON public.warehouses;
CREATE POLICY mnty_warehouses_scope_insert
  ON public.warehouses AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

DROP POLICY IF EXISTS mnty_warehouses_scope_update ON public.warehouses;
CREATE POLICY mnty_warehouses_scope_update
  ON public.warehouses AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

DROP POLICY IF EXISTS mnty_warehouses_scope_delete ON public.warehouses;
CREATE POLICY mnty_warehouses_scope_delete
  ON public.warehouses AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

DROP POLICY IF EXISTS mnty_stock_balances_scope_select ON public.stock_balances;
CREATE POLICY mnty_stock_balances_scope_select
  ON public.stock_balances AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false));

DROP POLICY IF EXISTS mnty_inventory_transactions_scope_select ON public.inventory_transactions;
CREATE POLICY mnty_inventory_transactions_scope_select
  ON public.inventory_transactions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false));

DROP POLICY IF EXISTS mnty_inventory_transactions_scope_insert ON public.inventory_transactions;
CREATE POLICY mnty_inventory_transactions_scope_insert
  ON public.inventory_transactions AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true)
  );

-- Business credit is a business-level financial record (no branch_id exists).
-- Branch-scoped users therefore do not inherit access to the entire business
-- credit account or its billing periods.
DROP POLICY IF EXISTS mnty_credit_accounts_scope_select ON public.credit_accounts;
CREATE POLICY mnty_credit_accounts_scope_select
  ON public.credit_accounts AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false));

DROP POLICY IF EXISTS mnty_credit_periods_scope_select ON public.credit_periods;
CREATE POLICY mnty_credit_periods_scope_select
  ON public.credit_periods AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.credit_accounts AS account
       WHERE account.id = credit_periods.credit_account_id
         AND account.tenant_id = credit_periods.tenant_id
         AND public.mnty_has_business_scope(account.tenant_id, account.business_id, NULL, false, false)
    )
  );

-- Wallet rows have owner_type/owner_id but no business_id, branch_id or
-- enforced owner relation. Until owner_id is mapped to a canonical business,
-- customer or partner record, do not expose tenant-wide wallet balances to
-- business- or branch-scoped finance memberships.
DROP POLICY IF EXISTS mnty_wallet_accounts_scope_select ON public.wallet_accounts;
CREATE POLICY mnty_wallet_accounts_scope_select
  ON public.wallet_accounts AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    public.mnty_is_registered_platform_admin()
    OR EXISTS (
      SELECT 1
        FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = wallet_accounts.tenant_id
         AND membership.status = 'ACTIVE'
         AND membership.business_id IS NULL
         AND membership.branch_id IS NULL
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER')
    )
  );

DROP POLICY IF EXISTS mnty_wallet_transactions_scope_select ON public.wallet_transactions;
CREATE POLICY mnty_wallet_transactions_scope_select
  ON public.wallet_transactions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    public.mnty_is_registered_platform_admin()
    OR EXISTS (
      SELECT 1
        FROM public.wallet_accounts AS account
        JOIN public.user_memberships AS membership
          ON membership.tenant_id = account.tenant_id
       WHERE account.id = wallet_transactions.wallet_id
         AND account.tenant_id = wallet_transactions.tenant_id
         AND membership.user_id = (SELECT auth.uid())
         AND membership.status = 'ACTIVE'
         AND membership.business_id IS NULL
         AND membership.branch_id IS NULL
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER')
    )
  );

-- Deliberately unchanged: no existing policy is removed, no rows are updated
-- or deleted, no grants are widened and no Service Role credential is exposed.
-- Wallet/credit changes above are read-only restrictive guards; payment and
-- ledger mutation procedures and write policies remain untouched.
