# Recovered Production Edge Function snapshots — 2026-12-04

**Purpose:** preserve read-only copies of deployed Production function sources for provenance, security review, and controlled migration back into tracked source.

**Safety:** every file in this directory is an archival snapshot only. These paths are deliberately outside `supabase/functions/` and MUST NOT be deployed directly. No Production or DEMO resource was changed by this recovery.

**Source:** Supabase Production project `MANTIQATIX FINAL`, project ref `moyhiluyhjsujhwlyeuu`. The source bytes were retrieved from the currently deployed Edge Function versions on 2026-12-04.

**Important:** recovered source is not a security approval. Treat each snapshot as untrusted until its callers, database RPC contracts, grants, RLS, secrets, CORS, idempotency, and rollback behavior have been reviewed. Do not copy a snapshot into `supabase/functions/` or deploy it as-is.

## Recovered functions

| Function | Deployed version | verify_jwt | Deployed bundle hash (`ezbr_sha256`) |
|---|---:|---:|---|
| `financial-journal` | 4 | true | `79ee18d0544e7cab8fe33fe84c27a5017d1163f411eb5b9e07b99fd79e16e366` |
| `post-financial-journal` | 4 | true | `9496c2311aa48e916ea884b3dc458f21c90763baf4551e0dd16db52214cae987` |
| `settlement-create` | 6 | true | `a2fd2e6a0692b58c054dc659ba128f640a6b46700246f8bc8645ae6850d7fe18` |
| `settlement-financial-atomic` | 5 | true | `f9afab1108159f8aba3631e6aeab7395bd0225e6cf7ffc840e5af7c5a008b11d` |
| `payment-webhook` | 4 | false | `1a415557f2fccaec6704fcc01a4b71dbaedc95b5f9c611fef23781c4b18d8642` |
| `payment-intent` | 10 | true | `d0ad08d9a87bb4dc3740c24aa3986453863012af1774f5f85a6cd38350262638` |
| `order-create` | 12 | true | `621789411afaa2e4d71e0880cdb13b416c1118a2cd17960f61804d3b1302ec20` |
| `order-status-update` | 7 | true | `457465aa24b82e11c9df28572334c1c828da546c8d8a2e93e5b3c8a56b082bad` |



## Coverage correction — exact Production inventory

The final inventory is **45 active Production functions**:
- **42 exact deployed snapshots** archived here, comprising 61 source/config files.
- **3 functions** are byte-for-byte identical to their tracked deployable source: `api` v20, `business-branch-admin` v8, and `public-catalog-directory` v26.
- The 42 snapshots comprise the 40 functions that previously lacked matching tracked source plus two tracked functions whose deployed versions differed (`catalog-admin` v34 and `ai-studio-assist` v1).
- Combined representation is 45/45, with no missing or extra slugs. The 42 archives remain non-deployable historical snapshots.

## Known P6 integration findings

- `financial-journal` invokes `public.post_financial_journal(jsonb,jsonb)`; Production ACL inspection shows no EXECUTE for `service_role`, `authenticated`, or `anon`.
- `post-financial-journal` invokes `public.post_financial_journal_backend(uuid,jsonb,jsonb)` from a service-role client without forwarding the user's Authorization context. Production ACL inspection shows no EXECUTE for `service_role`, `authenticated`, or `anon`; the function also requires `p_user_id = auth.uid()`.
- `settlement-create` calls `public.create_settlement_backend(...)` through a user-scoped client, while Production grants EXECUTE only to `service_role`.
- These are confirmed function/RPC contract mismatches. Whether every route is still called by a live frontend flow remains a separate caller-discovery task. Do not widen grants as a quick fix.

## Required follow-up

1. Find all live and repository callers for each function.
2. Decide whether each route is supported, superseded, or retired.
3. For supported routes, design one authenticated service boundary that verifies the caller, tenant/business/branch scope, and actor identity server-side.
4. Align RPC EXECUTE grants with the chosen boundary; never grant PUBLIC/anon as a workaround.
5. Add Deno, RPC authorization, idempotency, negative-scope, and transaction tests.
6. Validate against a disposable PostgreSQL environment before any deployment.

## Exact read-back verification

On 2026-12-04, all 42 archived manifest entries were re-read from the live Production Edge Function API. Every deployed version and `ezbr_sha256` matched the manifest. All 61 manifest-listed source/config files were compared byte-for-byte with the live function files; all 61 matched after restoring the previously missing `mnty-provider-onboarding-submit/deno.json`.

This verifies archival fidelity only. It does not certify the functions as secure, prove database/RPC parity, or authorize deployment.


## Additional Production review findings (read-only)

### Subscription trial authorization — P1

- `subscription-start-trial` v4 and `public.start_business_trial_backend` accept any ACTIVE membership for the supplied business rather than restricting the actor to `OWNER`/`BUSINESS_OWNER`.
- Production currently has an ACTIVE business-scoped `CUSTOMER` membership, so the role gap is reachable for a lower-privilege account.
- The SQL idempotency lookup returned an existing row without comparing actor, business, tier, sector, or trial duration; the table only has a globally unique idempotency-key index and no active-subscription-per-business index.
- Candidate source/SQL hardening is in Draft PR #195. It is not deployed; PostgreSQL transaction tests remain required.

### Business deactivation — broken Edge Function/RPC contract

- `business-deactivate` v4 verifies a user token, then invokes `public.deactivate_business(uuid,text)` through a service-role client.
- The Production RPC has no EXECUTE grant for `service_role`, `authenticated`, or `anon`; its body also relies on `auth.uid()`, which is not forwarded by the service-role client.
- This endpoint is therefore not a functioning authorized route in its current form. Do not fix by granting broad EXECUTE; redesign the caller/RPC boundary.

### ERP purchase receiving — P1 data-integrity and branch-scope blocker

- `erp-purchase-receive` v4 writes `stock_balances`, `erp_purchase_receipts`, and `inventory_transactions` as separate service-role requests, not one database transaction. A later insert failure can leave earlier stock changes committed.
- It checks that the user has one of several business roles but does not select or enforce membership `branch_id`; a branch-scoped employee/staff can target another branch's warehouse in the same business.
- It checks warehouse and product tenant/business, but does not verify that `purchase_order_id` exists, belongs to the same tenant/business, is in a receivable status, or authorizes the product/quantity.
- Production schema has no purchase-order line-item table, and `erp_purchase_receipts.purchase_order_id` has no foreign key. Ordered quantity/product validation cannot be made reliable until the purchase-order model is completed.
- Required fix: an atomic service RPC that derives/validates actor scope, locks the purchase order and stock balance, verifies order/warehouse/product/branch relationships, and writes receipt + inventory transaction + balance in one transaction. Do not deploy the current route as an accepted ERP receiving workflow.

### Other hardening signals

- `erp-product-create` allows `EMPLOYEE`/`STAFF` and treats a NULL membership branch as cross-branch access. Current Production has no active business-scoped employee/staff membership, but the authorization rule must be narrowed before those roles are assigned to branches.
- `business-register` treats a `SUPER_ADMIN` membership with `permissions.scope=PLATFORM` and `full_control=true` as a platform-root fallback without checking the `private.platform_admins` registry. The current active root membership also exists in the registry; this is a source hardening requirement, not a confirmed current registry mismatch.
- `mnty-push-dispatch` has `verify_jwt=false` but checks a dedicated `x-mnty-push-secret` against the stored webhook secret. This is an internal shared-secret route, not a public unauthenticated route.
- `health`, `cleanup-catalog-media`, `paymob-webhook`, and `payment-webhook` use custom bearer/secret/signature checks despite `verify_jwt=false`; verify these independently before changing JWT settings.


### SMM order creation — P1 schema/contract mismatch

- Production `smm-gateway` v14 inserts and queries `smm_orders.idempotency_key`.
- The live `public.smm_orders` table has no `idempotency_key` column and no unique per-user idempotency index. The current `place_order` path therefore fails at the initial order insert and its duplicate lookup also fails against the missing column; it cannot reach wallet debit/provider submission on this schema.
- Production `smm_debit_wallet` locks the wallet row but does not check for an existing debit with the same `reference_id`; `smm_wallet_transactions` has no unique debit-reference index.
- Draft PR #198 tracks all seven deployed source files and proposes the missing order idempotency column/index plus an idempotent wallet debit RPC. No SQL was applied and no wallet transaction was created.

- Draft PR #200 proposes restoring `business-deactivate` through an authenticated user-scoped RPC, using the registry-backed platform-admin predicate and an authenticated-only EXECUTE grant. The SQL remains a proposal; no Production grant was changed.

## Additional P1 inventory integrity finding — `erp-purchase-receive` v4

Read-only review of the deployed source and Production table constraints found a critical non-atomic receiving workflow:

- The function validates an active membership and checks that the role is in an allowlist, but selects no membership `branch_id`; it does not compare the selected warehouse branch against the caller's assigned branch. The request body also supplies tenant/business/warehouse/product IDs, so branch authorization must be derived and enforced server-side.
- It validates that a warehouse and catalog item belong to the supplied tenant/business, but does not load or validate the supplied `purchase_order_id` against `erp_purchase_orders`, supplier, tenant, business, status, or ordered line quantity.
- It increments or inserts `stock_balances`, then separately inserts `erp_purchase_receipts`, then separately inserts `inventory_transactions`. There is no single database transaction/RPC boundary. A failure after the balance write can leave inventory increased without a receipt or inventory transaction; a failure after receipt insert can leave no transaction record.
- The Production schema has a unique `(warehouse_id, product_id)` constraint on `stock_balances`, but the function's read-then-insert path has no conflict recovery/atomic upsert; concurrent first receipts can race.
- `erp_purchase_receipts.purchase_order_id` has no foreign-key constraint to `erp_purchase_orders`; the function's body also does not verify that relationship.
- The receipt idempotency pre-check is a read followed by later writes. The unique `(business_id, receipt_number)` constraint prevents duplicate rows but does not make the multi-step stock mutation idempotent under concurrent retries: two requests can both pass the pre-check, both mutate stock, and one later fail on the receipt unique constraint.

**Disposition:** P1/P0 release blocker for inventory correctness. Replace the multi-request write sequence with one database transaction/RPC that locks and validates the purchase order and relevant stock row, verifies caller membership including branch scope, enforces remaining receivable quantity and order status, applies a unique idempotency key, and atomically writes receipt + stock balance + inventory transaction. Add concurrent retry, mid-transaction failure, cross-branch, foreign-order, over-receipt, and invalid-status tests. Do not attempt a Production fix by widening grants or patching live data.
