# Public Directory Database Contract

## Change status
No migration or database write was introduced by the current P2 search change.

## Existing data sources
The Edge Function currently reads the existing tenant, business, provider-profile, branch, catalog-item and price records, plus the existing platform settings used for public activity-module overrides. The exact selected columns and filters are defined in `supabase/functions/public-catalog-directory/index.ts`.

## Publication and visibility rules
- Tenants must be active and must not be identified as test/isolation tenants by the endpoint's existing exclusion logic.
- Businesses must be active and either explicitly published or platform-owned showcase entries.
- Catalog items must be active and explicitly available for public catalog display.
- Price display requires explicit public price visibility and a valid current price row.
- Contact and branch coordinate exposure requires verified public-contact consent evidence.

## Safety
The directory is read-only. Do not add destructive migrations or weaken RLS to make public browsing work. Any future schema change must be additive, separately reviewed, and accompanied by migration and RLS tests.
