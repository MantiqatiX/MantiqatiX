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

On 2026-12-04, all 40 manifest entries were re-read from the live Production Edge Function API. Every deployed version and `ezbr_sha256` matched the manifest. All 55 manifest-listed source files were compared byte-for-byte with the live function files; all 55 matched after restoring the previously missing `mnty-provider-onboarding-submit/deno.json`.

This verifies archival fidelity only. It does not certify the functions as secure, prove database/RPC parity, or authorize deployment.
