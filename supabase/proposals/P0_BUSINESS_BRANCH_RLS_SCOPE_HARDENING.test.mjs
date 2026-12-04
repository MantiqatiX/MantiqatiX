import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.sql", import.meta.url), "utf8");

test("scope helper is caller-scoped, non-anonymous, invoker-security and search-path pinned", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_has_business_scope\(/);
  assert.match(sql, /SECURITY INVOKER/);
  assert.match(sql, /SET search_path = ''/);
  assert.match(sql, /auth\.uid\(\) IS NOT NULL/);
  assert.match(sql, /is_anonymous/);
  assert.match(sql, /membership\.user_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(sql, /membership\.status = 'ACTIVE'/);
  assert.match(sql, /membership\.business_id = p_business_id/);
  assert.match(sql, /upper\(membership\.role::text\) IN \('OWNER', 'ADMIN'\)/);
  assert.match(sql, /public\.mnty_is_registered_platform_admin\(\)/);
});

test("scope helper grants execution only to authenticated callers", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_has_business_scope\([\s\S]*?FROM PUBLIC;/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_has_business_scope\([\s\S]*?FROM anon;/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.mnty_has_business_scope\([\s\S]*?TO authenticated;/);
  assert.doesNotMatch(sql, /GRANT EXECUTE[\s\S]*TO anon/);
  assert.doesNotMatch(sql, /service_role/);
});

const requiredPolicies = [
  ["businesses", "mnty_businesses_scope_select", "FOR SELECT"],
  ["businesses", "mnty_businesses_scope_insert", "FOR INSERT"],
  ["businesses", "mnty_businesses_scope_update", "FOR UPDATE"],
  ["businesses", "mnty_businesses_scope_delete", "FOR DELETE"],
  ["branches", "mnty_branches_scope_select", "FOR SELECT"],
  ["branches", "mnty_branches_scope_insert", "FOR INSERT"],
  ["branches", "mnty_branches_scope_update", "FOR UPDATE"],
  ["branches", "mnty_branches_scope_delete", "FOR DELETE"],
  ["catalog_items", "mnty_catalog_items_scope_select", "FOR SELECT"],
  ["catalog_item_prices", "mnty_catalog_item_prices_scope_select", "FOR SELECT"],
  ["catalog_item_options", "mnty_catalog_item_options_scope_select", "FOR SELECT"],
  ["catalog_business_settings", "mnty_catalog_business_settings_scope_select", "FOR SELECT"],
  ["warehouses", "mnty_warehouses_scope_select", "FOR SELECT"],
  ["warehouses", "mnty_warehouses_scope_insert", "FOR INSERT"],
  ["warehouses", "mnty_warehouses_scope_update", "FOR UPDATE"],
  ["warehouses", "mnty_warehouses_scope_delete", "FOR DELETE"],
  ["stock_balances", "mnty_stock_balances_scope_select", "FOR SELECT"],
  ["inventory_transactions", "mnty_inventory_transactions_scope_select", "FOR SELECT"],
  ["inventory_transactions", "mnty_inventory_transactions_scope_insert", "FOR INSERT"],
  ["credit_accounts", "mnty_credit_accounts_scope_select", "FOR SELECT"],
  ["credit_periods", "mnty_credit_periods_scope_select", "FOR SELECT"],
  ["wallet_accounts", "mnty_wallet_accounts_scope_select", "FOR SELECT"],
  ["wallet_transactions", "mnty_wallet_transactions_scope_select", "FOR SELECT"],
];

for (const [table, policy, command] of requiredPolicies) {
  test(`${table} has restrictive ${command} policy ${policy}`, () => {
    const start = sql.indexOf(`CREATE POLICY ${policy}`);
    assert.notEqual(start, -1, `missing policy ${policy}`);
    const end = sql.indexOf(";", start);
    const statement = sql.slice(start, end + 1);
    assert.match(statement, new RegExp(`ON public\\.${table} AS RESTRICTIVE ${command}`));
    if (table.startsWith("wallet_")) {
      assert.match(statement, /public\.mnty_is_registered_platform_admin\(|public\.user_memberships/);
    } else {
      assert.match(statement, /public\.mnty_has_business_scope\(/);
    }
  });
}

test("branch-scoped catalogue reads allow global rows but reject other branches", () => {
  assert.match(sql, /ON public\.catalog_items AS RESTRICTIVE FOR SELECT[\s\S]*?branch_id, true, false/);
  assert.match(sql, /ON public\.catalog_item_prices AS RESTRICTIVE FOR SELECT[\s\S]*?catalog_item_prices\.branch_id, true, false/);
  assert.match(sql, /ON public\.catalog_item_options AS RESTRICTIVE FOR SELECT[\s\S]*?item\.branch_id, true, false/);
  assert.match(sql, /ON public\.warehouses AS RESTRICTIVE FOR SELECT[\s\S]*?branch_id, false, false/);
});

test("branch-scoped memberships cannot read business-level credit accounts or periods", () => {
  assert.match(sql, /ON public\.credit_accounts AS RESTRICTIVE FOR SELECT[\s\S]*?NULL, false, false/);
  assert.match(sql, /ON public\.credit_periods AS RESTRICTIVE FOR SELECT[\s\S]*?NULL, false, false/);
});

test("wallet reads are fail-closed for business and branch scoped memberships", () => {
  assert.match(sql, /ON public\.wallet_accounts AS RESTRICTIVE FOR SELECT[\s\S]*?membership\.business_id IS NULL[\s\S]*?membership\.branch_id IS NULL/);
  assert.match(sql, /ON public\.wallet_transactions AS RESTRICTIVE FOR SELECT[\s\S]*?membership\.business_id IS NULL[\s\S]*?membership\.branch_id IS NULL/);
  assert.match(sql, /upper\(membership\.role::text\) IN \('OWNER', 'ADMIN', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER'\)/);
});

test("authenticated public showcase visibility is preserved", () => {
  assert.match(sql, /status = 'ACTIVE' AND COALESCE\(settings ->> 'showcase', 'false'\) = 'true'/);
  assert.match(sql, /mnty_businesses_scope_select[\s\S]*?AS RESTRICTIVE FOR SELECT TO authenticated/);
});

test("proposal is not automatically deployable and does not remove existing policies", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /reconciled with migration history/);
  assert.doesNotMatch(sql, /DROP POLICY IF EXISTS (?!mnty_)/);
  assert.doesNotMatch(sql, /ALTER TABLE[\s\S]*DISABLE ROW LEVEL SECURITY/i);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
