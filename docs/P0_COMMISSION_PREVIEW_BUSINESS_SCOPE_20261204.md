# Commission preview business-scope authorization review

Production read-only inspection on 2026-12-04 confirmed `preview_commission_backend(character varying, uuid, character varying, numeric)` is SECURITY DEFINER, executable by `authenticated`, and uses `search_path=public`. Its authorization delegates only to `assert_financial_membership(p_tenant_id)`, which checks a tenant finance role but does not bind that role to the requested `p_business_id` or deny branch-scoped finance membership.

A business-scoped finance user could therefore request commission preview for another business in the same tenant. The function also has no explicit anonymous-session guard; the delegated helper does not enforce the signed JWT `is_anonymous=false` claim.

Production `commission_rules` currently has zero rows, so no current commission rule data was observed exposed. This is a future cross-business authorization risk.

The proposal adds a private helper that requires a confirmed Auth identity; allows registered platform admins via `private.platform_admins`-backed `mnty_is_registered_platform_admin()`; allows tenant-wide OWNER/ADMIN/ACCOUNTANT/FINANCE_MANAGER/FINANCE roles; allows business-scoped BUSINESS_OWNER/OWNER/ADMIN/ACCOUNTANT/FINANCE_MANAGER/FINANCE only for the exact business; and denies branch-scoped memberships because commission rules are business-level and have no branch_id.

The public RPC signature, response contract and authenticated EXECUTE grant are preserved. Commission calculation logic is intentionally unchanged.

This proposal covers only `preview_commission_backend`. Other commission SECURITY DEFINER RPCs require separate review: `mnty_commission_rule_drafts`, `preview_commission_rule_draft`, `preview_commission_rule_resolution`, `create_commission_backend`, `resolve_commission_rule_backend`, and `confirm_cash_payment`. Three of these are authenticated-callable and still contain legacy SUPER_ADMIN membership checks.

No Production or DEMO database changes were made.
