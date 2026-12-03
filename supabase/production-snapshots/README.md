# Production Edge Function snapshots

This directory contains immutable source readbacks of deployed Production Edge Function versions where the current main source differs from the deployed version or where the active source has not yet been ported into the repository.

- These snapshots are **not deployment targets**.
- Do not run `supabase functions deploy` from this directory.
- Use `supabase/production-edge-function-manifest.json` to identify deployed versions, `verify_jwt` settings and source parity.
- Reconcile a snapshot into `supabase/functions/<slug>/` only through a reviewed PR with exact source comparison and tests.

Current snapshots:
- `ai-studio-assist/v1`
- `catalog-admin/v34`
- `paymob-webhook/v11`
- `mantigo-payment-intent/v6`

Paymob v11 remains active in Production; PR #135 is a separate un-deployed atomic v12 candidate.
