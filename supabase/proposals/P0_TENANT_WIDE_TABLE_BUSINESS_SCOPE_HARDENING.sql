-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Add restrictive business/branch isolation to tenant-scoped operational,
-- financial and audit tables whose current permissive policies are tenant-only.
-- Depends on:
--   * P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.sql
--   * P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.sql
-- This file adds only mnty_* restrictive policies and leaves existing policies
-- intact. It does not grant new table privileges or change public/anonymous
-- surfaces. Reconcile policy semantics and validate every identity on staging.

-- Business-scoped advertising. Public delivery remains through the existing
-- bounded public-ad function; this does not add anonymous table access.
DROP POLICY IF EXISTS mnty_advertisements_scope_select ON public.advertisements;
CREATE POLICY mnty_advertisements_scope_select
  ON public.advertisements AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false));

DROP POLICY IF EXISTS mnty_advertisements_scope_insert ON public.advertisements;
CREATE POLICY mnty_advertisements_scope_insert
  ON public.advertisements AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true));

DROP POLICY IF EXISTS mnty_advertisements_scope_update ON public.advertisements;
CREATE POLICY mnty_advertisements_scope_update
  ON public.advertisements AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true));

DROP POLICY IF EXISTS mnty_advertisements_scope_delete ON public.advertisements;
CREATE POLICY mnty_advertisements_scope_delete
  ON public.advertisements AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true));

-- Approval requests: requesters retain visibility of their own requests;
-- reviewers are limited to the represented business and branch.
DROP POLICY IF EXISTS mnty_approval_requests_scope_select ON public.approval_requests;
CREATE POLICY mnty_approval_requests_scope_select
  ON public.approval_requests AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    requested_by = (SELECT auth.uid())
    OR public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
  );

DROP POLICY IF EXISTS mnty_approval_requests_scope_insert ON public.approval_requests;
CREATE POLICY mnty_approval_requests_scope_insert
  ON public.approval_requests AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    requested_by = (SELECT auth.uid())
    AND public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
  );

DROP POLICY IF EXISTS mnty_approval_requests_scope_update ON public.approval_requests;
CREATE POLICY mnty_approval_requests_scope_update
  ON public.approval_requests AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

-- Audit records are scoped to the business/branch they describe. Client-side
-- inserts must identify the verified caller as actor.
DROP POLICY IF EXISTS mnty_audit_logs_scope_select ON public.audit_logs;
CREATE POLICY mnty_audit_logs_scope_select
  ON public.audit_logs AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false));

DROP POLICY IF EXISTS mnty_audit_logs_scope_insert ON public.audit_logs;
CREATE POLICY mnty_audit_logs_scope_insert
  ON public.audit_logs AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    actor_user_id = (SELECT auth.uid())
    AND public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
  );

-- Branch directory and department records.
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

DROP POLICY IF EXISTS mnty_departments_scope_select ON public.departments;
CREATE POLICY mnty_departments_scope_select
  ON public.departments AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false));

DROP POLICY IF EXISTS mnty_departments_scope_insert ON public.departments;
CREATE POLICY mnty_departments_scope_insert
  ON public.departments AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

DROP POLICY IF EXISTS mnty_departments_scope_update ON public.departments;
CREATE POLICY mnty_departments_scope_update
  ON public.departments AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

DROP POLICY IF EXISTS mnty_departments_scope_delete ON public.departments;
CREATE POLICY mnty_departments_scope_delete
  ON public.departments AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

-- Commission configuration is business-level and requires a business-wide
-- owner/admin write capability. Commission results are finance-readable only.
DROP POLICY IF EXISTS mnty_commission_rules_scope_select ON public.commission_rules;
CREATE POLICY mnty_commission_rules_scope_select
  ON public.commission_rules AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false));

DROP POLICY IF EXISTS mnty_commission_rules_scope_insert ON public.commission_rules;
CREATE POLICY mnty_commission_rules_scope_insert
  ON public.commission_rules AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true));

DROP POLICY IF EXISTS mnty_commission_rules_scope_update ON public.commission_rules;
CREATE POLICY mnty_commission_rules_scope_update
  ON public.commission_rules AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true));

DROP POLICY IF EXISTS mnty_commission_rules_scope_delete ON public.commission_rules;
CREATE POLICY mnty_commission_rules_scope_delete
  ON public.commission_rules AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, true));

DROP POLICY IF EXISTS mnty_commission_transactions_scope_select ON public.commission_transactions;
CREATE POLICY mnty_commission_transactions_scope_select
  ON public.commission_transactions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false)
    AND EXISTS (
      SELECT 1 FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = commission_transactions.tenant_id
         AND membership.status = 'ACTIVE'
         AND (membership.business_id = commission_transactions.business_id
              OR (membership.business_id IS NULL AND membership.branch_id IS NULL))
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'MANAGER', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER')
    )
  );

-- Financial obligations are tenant- and business-scoped; general ledger,
-- journal and refund data additionally require an appropriate finance role.
DROP POLICY IF EXISTS mnty_financial_obligations_scope_select ON public.financial_obligations;
CREATE POLICY mnty_financial_obligations_scope_select
  ON public.financial_obligations AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false));

DROP POLICY IF EXISTS mnty_general_ledger_scope_select ON public.general_ledger;
CREATE POLICY mnty_general_ledger_scope_select
  ON public.general_ledger AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false)
    AND EXISTS (
      SELECT 1 FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = general_ledger.tenant_id
         AND membership.status = 'ACTIVE'
         AND (membership.business_id = general_ledger.business_id
              OR (membership.business_id IS NULL AND membership.branch_id IS NULL))
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'MANAGER', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER')
    )
  );

DROP POLICY IF EXISTS mnty_journal_entries_scope_select ON public.journal_entries;
CREATE POLICY mnty_journal_entries_scope_select
  ON public.journal_entries AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
    AND EXISTS (
      SELECT 1 FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = journal_entries.tenant_id
         AND membership.status = 'ACTIVE'
         AND (membership.business_id = journal_entries.business_id
              OR (membership.business_id IS NULL AND membership.branch_id IS NULL))
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'MANAGER', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER')
    )
  );

DROP POLICY IF EXISTS mnty_journal_entries_scope_insert ON public.journal_entries;
CREATE POLICY mnty_journal_entries_scope_insert
  ON public.journal_entries AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true)
  );

DROP POLICY IF EXISTS mnty_journal_entries_scope_update ON public.journal_entries;
CREATE POLICY mnty_journal_entries_scope_update
  ON public.journal_entries AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true))
  WITH CHECK (public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, true));

DROP POLICY IF EXISTS mnty_order_status_history_scope_select ON public.order_status_history;
CREATE POLICY mnty_order_status_history_scope_select
  ON public.order_status_history AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders AS order_row
       WHERE order_row.id = order_status_history.order_id
         AND (
           order_row.customer_id = (SELECT auth.uid())
           OR public.mnty_has_business_scope(
             order_row.tenant_id, order_row.business_id, order_row.branch_id, false, false
           )
         )
    )
  );

DROP POLICY IF EXISTS mnty_order_status_history_scope_insert ON public.order_status_history;
CREATE POLICY mnty_order_status_history_scope_insert
  ON public.order_status_history AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    changed_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.orders AS order_row
       WHERE order_row.id = order_status_history.order_id
         AND order_row.tenant_id = order_status_history.tenant_id
         AND order_row.business_id = order_status_history.business_id
         AND order_row.branch_id IS NOT DISTINCT FROM order_status_history.branch_id
         AND public.mnty_has_business_scope(
           order_row.tenant_id, order_row.business_id, order_row.branch_id, false, true
         )
    )
  );

-- Orders preserve customer/assigned-partner visibility. Business members see
-- only rows in their business and assigned branch.
DROP POLICY IF EXISTS mnty_orders_scope_select ON public.orders;
CREATE POLICY mnty_orders_scope_select
  ON public.orders AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    customer_id = (SELECT auth.uid())
    OR assigned_partner_id = (SELECT auth.uid())
    OR public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
  );

DROP POLICY IF EXISTS mnty_orders_scope_update ON public.orders;
CREATE POLICY mnty_orders_scope_update
  ON public.orders AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
    AND EXISTS (
      SELECT 1 FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = orders.tenant_id
         AND membership.status = 'ACTIVE'
         AND (membership.business_id = orders.business_id
              OR (membership.business_id IS NULL AND membership.branch_id IS NULL))
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'EMPLOYEE')
    )
  )
  WITH CHECK (
    public.mnty_has_business_scope(tenant_id, business_id, branch_id, false, false)
    AND EXISTS (
      SELECT 1 FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = orders.tenant_id
         AND membership.status = 'ACTIVE'
         AND (membership.business_id = orders.business_id
              OR (membership.business_id IS NULL AND membership.branch_id IS NULL))
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'EMPLOYEE')
    )
  );

DROP POLICY IF EXISTS mnty_refund_transactions_scope_select ON public.refund_transactions;
CREATE POLICY mnty_refund_transactions_scope_select
  ON public.refund_transactions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    public.mnty_has_business_scope(tenant_id, business_id, NULL, false, false)
    AND EXISTS (
      SELECT 1 FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.tenant_id = refund_transactions.tenant_id
         AND membership.status = 'ACTIVE'
         AND (membership.business_id = refund_transactions.business_id
              OR (membership.business_id IS NULL AND membership.branch_id IS NULL))
         AND upper(membership.role::text) IN ('OWNER', 'ADMIN', 'ACCOUNTANT', 'FINANCE_MANAGER', 'FINANCE')
    )
  );

-- Feature flags can be globally visible where tenant_id is NULL, but scoped
-- flags require the matching tenant/business/branch. Only the registry can
-- write platform feature flags.
DROP POLICY IF EXISTS mnty_platform_feature_flags_scope_select ON public.platform_feature_flags;
CREATE POLICY mnty_platform_feature_flags_scope_select
  ON public.platform_feature_flags AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    tenant_id IS NULL
    OR public.mnty_has_business_scope(tenant_id, business_id, branch_id, true, false)
  );

DROP POLICY IF EXISTS mnty_platform_feature_flags_registry_insert ON public.platform_feature_flags;
CREATE POLICY mnty_platform_feature_flags_registry_insert
  ON public.platform_feature_flags AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.mnty_is_registered_platform_admin());

DROP POLICY IF EXISTS mnty_platform_feature_flags_registry_update ON public.platform_feature_flags;
CREATE POLICY mnty_platform_feature_flags_registry_update
  ON public.platform_feature_flags AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.mnty_is_registered_platform_admin())
  WITH CHECK (public.mnty_is_registered_platform_admin());

DROP POLICY IF EXISTS mnty_platform_feature_flags_registry_delete ON public.platform_feature_flags;
CREATE POLICY mnty_platform_feature_flags_registry_delete
  ON public.platform_feature_flags AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.mnty_is_registered_platform_admin());

COMMENT ON POLICY mnty_advertisements_scope_select ON public.advertisements IS
  'Restricts authenticated advertisement rows to the caller business; public ad delivery remains through the bounded public RPC.';
COMMENT ON POLICY mnty_orders_scope_select ON public.orders IS
  'Preserves customer/assigned-partner access and scopes business-member access to the matching business and branch.';
COMMENT ON POLICY mnty_platform_feature_flags_registry_update ON public.platform_feature_flags IS
  'Platform feature-flag writes require private.platform_admins registry authority; membership labels are not root authority.';
