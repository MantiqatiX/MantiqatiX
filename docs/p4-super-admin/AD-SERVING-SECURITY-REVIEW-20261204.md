# Advertisement RPC Security Review — 2026-12-04

## Scope and method

Read-only inspection of the live Supabase project `moyhiluyhjsujhwlyeuu` and the P4 branch. No database, Auth, grants, RLS, secrets, Edge Functions, or production data were changed.

Reviewed:
- `public.get_mnty_targeted_advertisements(varchar, varchar, varchar, double precision, double precision, varchar, integer)`
- Function definition, owner, execution mode, function configuration, and expanded ACL.
- Column projections, table ACLs, RLS/FORCE RLS flags, and policies for the four referenced tables.
- Current Supabase security linter result.

## Verified live findings

### Function properties

- Function exists in the exposed `public` schema.
- Owner: `postgres`.
- `SECURITY DEFINER`: enabled.
- `search_path`: explicitly set to empty.
- Volatility: `VOLATILE`.
- EXECUTE is granted to `anon` and `authenticated` (as well as `postgres`).
- Supabase security linter reports this as the single `anon_security_definer_function_executable` finding.

### Data projection and filters

The function returns only:
- advertisement ID and title;
- creative and target URLs;
- ad-space ID;
- match level;
- computed distance in kilometers.

The tenant ID, business ID, creator identity, approval metadata, campaign dates, and other operational fields are not part of its return projection.

The query filters tenant advertisements to ACTIVE + APPROVED and checks start/end windows. It also filters global advertisements to ACTIVE + APPROVED and checks their windows. Targeted ads are joined through active geographic areas and country scope. Results are deduplicated to the best match and ordered by match rank/distance/creation time.

The caller-supplied `p_limit` is bounded to 1–50, defaulting to 3.

### Underlying table controls

All four referenced tables currently have both RLS and FORCE RLS enabled.

- `advertisements`: table ACL includes anon only for maintenance privilege, not SELECT; authenticated has table privileges subject to RLS. The read policy for authenticated users is tenant-membership scoped. The function's SECURITY DEFINER execution bypasses this RLS boundary.
- `advertisement_target_locations`: direct table ACL is limited to postgres/service_role; an authenticated deny-all policy is present.
- `platform_geo_areas`: anon/authenticated have SELECT but an RLS policy limits public rows to ACTIVE Egyptian country/governorate/center areas. The function executes as postgres and therefore does not rely on this policy for its own query.
- `platform_global_advertisements`: direct table ACL is limited to postgres/service_role; an authenticated deny-all policy is present.

## Security assessment

### What is good

- Empty `search_path` reduces object-shadowing risk for this SECURITY DEFINER function.
- The output projection is comparatively narrow and excludes tenant/business ownership and internal approval fields.
- Tenant ads are served only when active and approved and within their scheduling window.
- Global ads have equivalent active/approved/time-window filters.
- Result count is bounded.
- Supporting tables are not generally exposed for direct anonymous reads.

### Remaining risks / gaps

1. **Intent must be explicitly confirmed.** The linter finding is real. Public anonymous ad delivery may be an intentional product requirement, but that intent is not proven by database state alone. If anonymous ad serving is not required, EXECUTE should not remain granted to anon. No grant change was made.
2. **SECURITY DEFINER bypasses RLS.** The function intentionally reads tables whose direct access is restricted. The function body therefore becomes the effective public data boundary and must receive dedicated regression tests.
3. **Caller parameters are not fully validated.** The country/governorate/center codes and coordinates are not format/range validated in the function. The result limit is bounded, but invalid or extreme coordinate inputs should be rejected explicitly rather than left to trigonometric/database behavior.
4. **Global ad exposure is intentionally broad in the current query.** Global ads are combined regardless of the supplied country code. Confirm this is the intended targeting model.
5. **URL safety is outside the SQL projection.** The function returns `creative_url` and `target_url`; content moderation, allowed schemes/domains, and safe rendering/link handling must be enforced in the ad publishing pipeline and client.

## Recommended disposition

Do not blindly revoke anon EXECUTE: that may break public ad serving. First confirm the public-advertising requirement and inspect the application call sites.

If public delivery is required:
- Keep the function as a narrowly scoped public read contract, with an explicit security comment/documented owner.
- Add strict validation for country/area codes and finite latitude/longitude bounds (latitude -90..90, longitude -180..180); reject invalid pairs.
- Keep the bounded result limit.
- Add isolated tests for anonymous execution, authenticated execution, non-approved/inactive/expired ads, tenant isolation, cross-country behavior, global ads, malformed codes, invalid coordinates, and result-limit bounds.
- Verify client rendering prevents unsafe URL schemes and untrusted HTML.

If public delivery is not required:
- Remove anon EXECUTE using a reviewed migration and test that authenticated product flows still work. This is a production grant change and requires explicit approval.

## Release status

- Review: completed for this function's definition, grants, output projection, table ACL/RLS/policies.
- Application call-site intent: not yet verified.
- Isolated authorization/negative tests: not yet run.
- Production change: none.
- This finding remains a release gate until intended public exposure and test coverage are confirmed.

## Evidence references

Live read-only inspection on 2026-12-04:
- Function definition: SECURITY DEFINER, owner postgres, empty search_path, bounded result limit 1–50.
- Function ACL: EXECUTE for postgres, anon, authenticated.
- Four referenced tables: RLS and FORCE RLS enabled.
- Security linter: one anon SECURITY DEFINER executable finding, naming this function.
