# Commission preview business-scope authorization review

Production read-only inspection on 2026-12-04 confirmed `preview_commission_backend(character varying, uuid, character varying, numeric)` is SECURITY DEFINER, executable by `authenticated`, and uses `search_path=public`. Its authorization delegates only to `assert_financial_membership(p_tenant_id)`, which checks a tenant finance role but does not bind that role to the requested `p_business_id` or deny branch-scoped finance membership.

A business-scoped finance user could therefore request commission preview for another business in the same tenant. The function also has no explicit anonymous-session guard; the delegated helper does not enforce the signed JWT `is_anonymous=false` claim.

Production `commission_rules` currently has zero rows, so no current commission rule data was observed exposed. This is a future cross-business authorization risk.

The proposal adds a private helper that requires a confirmed Auth identity; allows registered platform admins via `private.platform_admins`-backed `mnty_is_registered_platform_admin()`; allows tenant-wide OWNER/ADMIN/ACCOUNTANT/FINANCE_MANAGER/FINANCE roles; allows business-scoped BUSINESS_OWNER/OWNER/ADMIN/ACCOUNTANT/FINANCE_MANAGER/FINANCE only for the exact business; and denies branch-scoped memberships because commission rules are business-level and have no branch_id.

The public RPC signature, response contract and authenticated EXECUTE grant are preserved. Commission calculation logic is intentionally unchanged.

This proposal covers only `preview_commission_backend`. Other commission SECURITY DEFINER RPCs require separate review: `mnty_commission_rule_drafts`, `preview_commission_rule_draft`, `preview_commission_rule_resolution`, `create_commission_backend`, `resolve_commission_rule_backend`, and `confirm_cash_payment`. Three of these are authenticated-callable and still contain legacy SUPER_ADMIN membership checks.

No Production or DEMO database changes were made.

## Related commission RPCs — separate P0 blockers

A second read-only inventory identified three additional authenticated-callable SECURITY DEFINER RPCs:

- `mnty_commission_rule_drafts(text, varchar, varchar, jsonb)`: its root check still trusts a tenant membership marked `SUPER_ADMIN` with PLATFORM/full_control metadata. Its tenant check accepts any active OWNER/BUSINESS_OWNER/ADMIN/MANAGER membership without binding business_id or branch_id. LIST and AUDIT return every commission rule/audit row for the tenant. SAVE validates that a requested business belongs to the tenant, but does not verify that the actor is authorized for that specific business.
- `preview_commission_rule_draft(varchar, varchar, numeric)`: it uses the same legacy SUPER_ADMIN membership predicate and tenant-role check, then previews any draft rule in the tenant without checking the caller's business scope.
- `preview_commission_rule_resolution(varchar, uuid, varchar, text, text, text, text, numeric)`: it uses the same legacy SUPER_ADMIN membership predicate and tenant-role check. It verifies the supplied business belongs to the tenant, but does not verify that the caller is a member of that business; it can return candidate rule data across the tenant.

All three have authenticated EXECUTE and empty search_path, but their platform-root trust and business authorization remain insufficient. They are not changed by this PR and must be fixed before enabling commission-rule management/preview for tenant/business-scoped users.

Other functions in the same inventory are service_role-only or owner-only: `confirm_cash_payment`, `process_verified_provider_payment`, `create_commission_backend`, and `resolve_commission_rule_backend`. Their trusted Edge/internal callers and call chains still require review, but they are not directly executable by authenticated clients in the current Production ACL inventory.
