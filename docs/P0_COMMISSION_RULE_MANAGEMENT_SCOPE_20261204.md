# Commission rule management and preview authorization review

Production read-only audit on 2026-12-04 identified three authenticated-callable SECURITY DEFINER RPCs with legacy membership-derived platform authority and tenant-wide membership checks:

- `mnty_commission_rule_drafts`: any active OWNER/BUSINESS_OWNER/ADMIN/MANAGER membership in a tenant can LIST all commission rules, AUDIT all rule changes, and SAVE/DELETE drafts. The SAVE path verifies a BUSINESS scope belongs to the tenant but does not verify that the actor belongs to that business.
- `preview_commission_rule_draft`: any active OWNER/BUSINESS_OWNER/ADMIN/MANAGER membership in the tenant can preview any draft rule, regardless of its business.
- `preview_commission_rule_resolution`: verifies that the supplied business belongs to the tenant but does not verify the actor's membership scope in that business. It can return rule candidates across the tenant.

All three still trust a `SUPER_ADMIN` membership with PLATFORM/full_control metadata instead of the private platform-admin registry.

The proposal replaces those authorization blocks with explicit confirmed-user checks, registry-backed platform-root authority, tenant-wide commission administration only for tenant-wide finance/admin roles, business-scoped rule SAVE/DELETE and preview only for matching business memberships, and tenant-wide-only LIST/AUDIT.

The proposal uses exact Production function definitions and preserves signatures, SECURITY DEFINER status, empty search_path, owners and existing ACLs. It is source-only and has not been applied to Production or DEMO.
