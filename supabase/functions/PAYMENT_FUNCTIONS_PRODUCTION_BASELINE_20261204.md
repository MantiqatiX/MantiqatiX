# Production Payment Edge Function Source Baseline — 2026-12-04

These files were exported read-only from the active Supabase Production Edge Function versions on 2026-12-04 and committed without behavioral edits:

| Function | Active Production version | Tracked source |
|---|---:|---|
| `paymob-webhook` | 11 | `supabase/functions/paymob-webhook/index.ts` |
| `payment-intent` | 10 | `supabase/functions/payment-intent/index.ts` |
| `mantigo-payment-intent` | 6 | `supabase/functions/mantigo-payment-intent/index.ts` |
| `subscription-payment-intent` | 5 | `supabase/functions/subscription-payment-intent/index.ts` |
| `digital-page-payment-intent` | 6 | `supabase/functions/digital-page-payment-intent/index.ts` |
| `payment-webhook` (generic shared-secret callback) | 4 | `supabase/functions/payment-webhook/index.ts` |

The source is a recovery baseline, not a deployment candidate. Do not deploy these files merely because they are now tracked. First compare the exported files with the Supabase version metadata, add order-binding and atomicity fixes, run Deno tests and staging payment tests, and obtain release approval.

No provider secrets, Supabase keys, or live payment payloads were exported. No Production Edge Function was changed.
