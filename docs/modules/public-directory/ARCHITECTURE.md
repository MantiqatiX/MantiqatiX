# Public Directory Architecture

## Module boundaries
- **Presentation:** `PublicDirectoryLanding` owns responsive directory presentation, filters, expansion, sharing and browser geolocation interaction.
- **Client domain/projection:** `publicPagesDirectory.ts` maps the endpoint's strict read-only payload into typed public activity, branch and catalog projections; it also owns search normalization and distance calculation.
- **Public API:** Supabase Edge Function `public-catalog-directory` is the server-side boundary. It queries approved public source rows and returns a whitelisted payload.
- **Persistence and authorization:** existing PostgreSQL tables, tenant relationships, RLS and explicit publication/consent flags remain authoritative. The directory does not write business data.

## Data flow
1. The UI requests the public directory through the existing endpoint.
2. The Edge Function validates request method/origin and server configuration.
3. The function selects active production tenants and explicitly published or platform-owned showcase businesses.
4. It resolves active provider, branch, catalog and price rows, applying server-side visibility rules and sanitizers.
5. The client validates the response contract and maps it into a read-only projection.
6. Search, sector/category/specialty/governorate filters and optional distance ordering operate on that projection.

## Contracts
- Response must include `accessMode: PUBLIC_DIRECTORY_READ_ONLY` and a `businesses` array.
- Invalid response contracts fail closed.
- Public contact information requires both the owner's public-contact enablement and verified consent audit evidence.
- Catalog prices are displayed only when the public metadata permits price display and a valid current price row exists.
- Coordinates are only surfaced through the existing consent-gated branch projection.

## Failure handling
- API/network errors display the unavailable state; no local seed/demo data is substituted.
- Invalid payloads throw a contract error and are not silently accepted.
- Missing coordinates simply exclude an activity from distance sorting.
- Geolocation denial/unavailability must preserve ordinary directory browsing.

## Integration points
Existing Supabase Auth, tenant model, public catalog metadata, consent audit and public Edge Function are reused. The public directory does not create a parallel auth or tenancy layer.
