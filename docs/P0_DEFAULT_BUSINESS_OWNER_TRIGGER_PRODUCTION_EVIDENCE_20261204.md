# Default business owner trigger — Production evidence

**Environment:** Supabase Production `MANTIQATIX FINAL`, PostgreSQL 17.6.1, read-only inspection 2026-12-04.

## Confirmed live trigger

- Enabled trigger: `trg_assign_default_owner_to_unowned_business` on `public.businesses`.
- Trigger function: `public.assign_default_owner_to_unowned_business()`.
- The function is SECURITY DEFINER with `search_path=public,auth`.
- It selects one hard-coded confirmed account by email and inserts an ACTIVE `BUSINESS_OWNER` membership with broad catalog/profile/content permissions whenever a new business has no owner membership.
- The trigger is not an internal FK/constraint trigger. The only catalog dependency found for the trigger function is this business trigger.

## Existing auto-assigned membership exposure

Read-only aggregate query found:
- 4 active memberships carrying `permissions.auto_assigned_default_owner=true`.
- They cover 4 distinct businesses.
- All 4 belong to the same user account.
- None of those memberships belongs to a user in `private.platform_admins`.
- None of the 4 businesses currently has another active BUSINESS_OWNER/OWNER membership.

This is not merely a future trigger risk. The existing default-owner memberships currently provide business-owner scope to one non-registry account across four businesses. The rightful owner for each business has not yet been verified.

## Safe disposition

1. Retire the trigger and its function to stop future automatic assignment.
2. Do not delete, deactivate, or rewrite the four existing memberships in this proposal.
3. Verify each business with its registration requester, legal/operational records and authorized owner before preparing a separate, approved data-repair script.
4. Add the verified requester as BUSINESS_OWNER with exact business scope and test access.
5. Only after the replacement owner is verified, revoke the auto-assigned membership for that business and confirm the account no longer has business-level access.
6. Re-run membership and RLS audits after each controlled repair.

## Release boundary

The PR #186 SQL is a source-only review proposal. No trigger, function or membership was changed in Production. Do not apply data repair using a guessed owner mapping.
