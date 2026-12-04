# Source verification

The branch extends the existing `verify:source` npm script to run:

```bash
node scripts/verify-source-safety.mjs
node --test \
  supabase/functions/erp-purchase-order-item/contract.test.mjs \
  supabase/functions/erp-purchase-receive/contract.test.mjs \
  supabase/proposals/P5_PURCHASE_ORDER_HEADER_AUTHORITY.test.mjs \
  supabase/proposals/P5_PURCHASE_ORDER_READ_API.test.mjs \
  supabase/proposals/P5_PURCHASE_ORDER_AUDIT_EVENTS.test.mjs
node scripts/verify-p5-edge-syntax.mjs
```

The final syntax script checks six Edge Functions using the repository's TypeScript dependency. This is syntax validation, not Deno type-checking or a live Supabase integration test.
