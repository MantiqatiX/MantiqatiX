import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_TENANT_WIDE_TABLE_BUSINESS_SCOPE_HARDENING.sql", import.meta.url), "utf8");

const policies = [
  ["advertisements", "mnty_advertisements_scope_select", "FOR SELECT"],
  ["advertisements", "mnty_advertisements_scope_insert", "FOR INSERT"],
  ["advertisements", "mnty_advertisements_scope_update", "FOR UPDATE"],
  ["advertisements", "mnty_advertisements_scope_delete", "FOR DELETE"],
  ["approval_requests", "mnty_approval_requests_scope_select", "FOR SELECT"],
  ["approval_requests", "mnty_approval_requests_scope_insert", "FOR INSERT"],
  ["approval_requests", "mnty_approval_requests_scope_update", "FOR UPDATE"],
  ["audit_logs", "mnty_audit_logs_scope_select", "FOR SELECT"],
  ["audit_logs", "mnty_audit_logs_scope_insert", "FOR INSERT"],
  ["branches", "mnty_branches_scope_select", "FOR SELECT"],
  ["branches", "mnty_branches_scope_insert", "FOR INSERT"],
  ["branches", "mnty_branches_scope_update", "FOR UPDATE"],
  ["branches", "mnty_branches_scope_delete", "FOR DELETE"],
  ["departments", "mnty_departments_scope_select", "FOR SELECT"],
  ["departments", "mnty_departments_scope_insert", "FOR INSERT"],
  ["departments", "mnty_departments_scope_update", "FOR UPDATE"],
  ["departments", "mnty_departments_scope_delete", "FOR DELETE"],
  ["commission_rules", "mnty_commission_rules_scope_select", "FOR SELECT"],
  ["commission_rules", "mnty_commission_rules_scope_insert", "FOR INSERT"],
  ["commission_rules", "mnty_commission_rules_scope_update", "FOR UPDATE"],
  ["commission_rules", "mnty_commission_rules_scope_delete", "FOR DELETE"],
  ["commission_transactions", "mnty_commission_transactions_scope_select", "FOR SELECT"],
  ["financial_obligations", "mnty_financial_obligations_scope_select", "FOR SELECT"],
  ["general_ledger", "mnty_general_ledger_scope_select", "FOR SELECT"],
  ["journal_entries", "mnty_journal_entries_scope_select", "FOR SELECT"],
  ["journal_entries", "mnty_journal_entries_scope_insert", "FOR INSERT"],
  ["journal_entries", "mnty_journal_entries_scope_update", "FOR UPDATE"],
  ["order_status_history", "mnty_order_status_history_scope_select", "FOR SELECT"],
  ["order_status_history", "mnty_order_status_history_scope_insert", "FOR INSERT"],
  ["orders", "mnty_orders_scope_select", "FOR SELECT"],
  ["orders", "mnty_orders_scope_update", "FOR UPDATE"],
  ["refund_transactions", "mnty_refund_transactions_scope_select", "FOR SELECT"],
  ["platform_feature_flags", "mnty_platform_feature_flags_scope_select", "FOR SELECT"],
  ["platform_feature_flags", "mnty_platform_feature_flags_registry_insert", "FOR INSERT"],
  ["platform_feature_flags", "mnty_platform_feature_flags_registry_update", "FOR UPDATE"],
  ["platform_feature_flags", "mnty_platform_feature_flags_registry_delete", "FOR DELETE"],
];

for (const [table, policy, command] of policies) {
  test(`${table} defines restrictive ${command} policy ${policy}`, () => {
    const start = sql.indexOf(`CREATE POLICY ${policy}`);
    assert.notEqual(start, -1, `missing policy ${policy}`);
    const end = sql.indexOf(";", start);
    const statement = sql.slice(start, end + 1);
    assert.match(statement, new RegExp(`ON public\\.${table} AS RESTRICTIVE ${command}`));
  });
}

test("audit log inserts are tied to the authenticated actor", () => {
  assert.match(sql, /actor_user_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(sql, /mnty_audit_logs_scope_insert[\s\S]*?mnty_has_business_scope/);
});

test("requesters retain their own approval read path and cannot submit another actor's request", () => {
  assert.match(sql, /mnty_approval_requests_scope_select[\s\S]*?requested_by = \(SELECT auth\.uid\(\)\)/);
  assert.match(sql, /mnty_approval_requests_scope_insert[\s\S]*?requested_by = \(SELECT auth\.uid\(\)\)/);
  assert.match(sql, /mnty_approval_requests_scope_insert[\s\S]*?mnty_has_business_scope/);
});

test("order customer and assigned-partner visibility is preserved", () => {
  assert.match(sql, /customer_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(sql, /assigned_partner_id = \(SELECT auth\.uid\(\)\)/);
});

test("financial read paths enforce business scope and finance role where required", () => {
  assert.match(sql, /mnty_commission_transactions_scope_select[\s\S]*?FINANCE_MANAGER/);
  assert.match(sql, /mnty_general_ledger_scope_select[\s\S]*?FINANCE_MANAGER/);
  assert.match(sql, /mnty_refund_transactions_scope_select[\s\S]*?FINANCE_MANAGER/);
});

test("platform feature-flag writes require the private platform registry", () => {
  assert.match(sql, /mnty_platform_feature_flags_registry_update[\s\S]*?mnty_is_registered_platform_admin\(\)/);
  assert.doesNotMatch(sql, /SUPER_ADMIN|full_control|scope.?=.?.?PLATFORM/);
});

test("the proposal adds only namespaced policies and preserves public ad RPC delivery", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /bounded public RPC/);
  assert.doesNotMatch(sql, /DROP POLICY IF EXISTS (?!mnty_)/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM|DISABLE ROW LEVEL SECURITY/i);
});
