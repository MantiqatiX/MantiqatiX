# Public Directory Implementation Notes

## Existing functionality retained
- Activity, category, specialty and governorate filtering.
- Public activity and branch share URLs.
- Catalog item display with visibility-aware prices.
- Branch-aware distance calculation and sorting.
- Consent-gated public contacts and coordinates.
- Explicit public publication and platform-owned showcase behavior.
- Fail-closed API and payload handling.

## Current change set
- Adds `normalizePublicDirectorySearchText` as a pure search-only transformation.
- Adds token-based `matchesPublicDirectorySearch` matching that is independent of token order.
- Includes branch names and branch codes in the search corpus.
- Applies the same normalization to sector keywords so normalized corpus text and sector terms remain comparable.
- Adds regression coverage for Arabic spelling variants, diacritics, tatweel, Arabic/Persian digits, Persian Kaf and branch search.

## Non-goals
- No database schema changes.
- No new public API fields.
- No modification of stored names, descriptions or catalog data.
- No changes to authentication, tenant membership or write permissions.
- No replacement of the existing directory UI or endpoint.

## Follow-up engineering
Validate all UI states in browser/device tests, review filter semantics against real published data, and verify the final branch head with CI before merge.
