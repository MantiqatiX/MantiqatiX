# P5 Purchase Orders — Production Readiness
**Status: BLOCKED / NOT CERTIFIED.**

The source workspace is connected to the existing dashboard and the expected P5 Edge Function contracts. The SQL proposals and seven Edge Functions have not been proven deployed to the target Supabase environment. The current production migration ledger has 328 entries while the P5 proposal set is still under source review; reconciliation and staging validation are prerequisites.

Release gates still open:
- [ ] Reconcile production migration history and schema without destructive changes.
- [ ] Apply proposals to an isolated staging branch and verify the complete schema.
- [ ] Deploy Edge Functions to staging and test caller-JWT and tenant/branch authorization.
- [ ] Run browser E2E, mobile responsive and accessibility tests.
- [ ] Run concurrency, idempotency, rollback and restore drills.
- [ ] Confirm monitoring, alerts and operational rollback procedure.
- [ ] Obtain review/approval and required CI checks before merge.

No production SQL, grants, Edge Functions, data or deployment was changed during this implementation.

## Additional P0 blockers found in live schema inspection (read-only)
- No supplier/vendor master table exists in the inspected `public` schema. `erp_purchase_orders.supplier_id` is currently a required varchar without a foreign key or validated supplier registry; the UI accepts a manually entered identifier. Do not treat supplier linkage as verified until a tenant-scoped supplier registry or a verified existing master is selected and enforced server-side.
- `chart_of_accounts`, `journal_entries`, and `general_ledger` currently contain zero rows. Purchase receipt processing updates stock and inventory records but does not post a balanced accounting journal. Do not enable financial posting until tenant/business account mapping, opening account configuration, and an idempotent journal-posting path are implemented and tested.
- The existing generic `post_financial_journal_backend` accepts client-supplied entry/line JSON and has no safe receipt-reference idempotency contract proven for this workflow. It must not be called blindly from purchase receiving.
