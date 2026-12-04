# MantiqatiX Public Business Directory (P2)

## Purpose
The public directory is a read-only discovery surface for explicitly published, active businesses and their publicly visible catalog items. It is part of MantiqatiX and uses the existing Supabase-backed public directory endpoint; it does not introduce a second identity, tenant, or data store.

## Current implementation
- UI: `src/components/public/PublicDirectoryLanding.tsx`
- Client projection, query normalization, filtering and distance helpers: `src/lib/publicPagesDirectory.ts`
- Regression tests: `src/lib/publicPagesDirectory.test.ts`
- Public read endpoint: `supabase/functions/public-catalog-directory/index.ts`
- Server-side visibility helpers: `supabase/functions/public-catalog-directory/_shared/`

## Search behavior
Search normalizes Arabic diacritics and tatweel, Alef variants, Taa Marbuta, Alef Maksura/Persian Yeh, Persian Kaf, Arabic/Persian digits, punctuation and whitespace. It then requires every query token to occur in the normalized activity/catalog/branch search corpus, independent of token order. Normalization is transient and does not alter stored data.

## Data and privacy boundary
Only records published by the existing public-directory contract are displayed. Contact fields remain gated by the existing consent and audit evidence; price visibility remains controlled by explicit catalog publication metadata and current valid price rows. The browser does not receive a service-role key.

## Validation status
See [TESTING.md](./TESTING.md) and [PRODUCTION-READINESS.md](./PRODUCTION-READINESS.md). This documentation does not certify production readiness. CI for the active pull request must pass before merge.
