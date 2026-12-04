# P4 Super Admin — Testing Evidence

## Automated checks

The repository source-verification workflow includes:
- Platform-admin registry authorization contract tests.
- Edge Function request/security contract tests.
- Business lifecycle command validation tests.
- Membership RPC proposal static contract tests.
- Tenant-scope helper tests.
- Global legal-document scope and tenant-ID syntax contract assertions.
- Deno type-check for the new Edge Function.
- TypeScript validation and frontend build.

## Executed evidence

- Focused local Node.js tests of tenant rejection, malformed settings and global/tenant PostgREST scope composition: **9/9 passed**.
- Previous exact-head PR #157 source-verification workflow run for commit `e641dca7c344a974cf97f104743782cd0896ff6e`: **success**.
- Latest successful P4 source-verification run `47236092245` for commit `f7ff3477820e415404a1c79a90ba9e5556660dfe`: **success** (includes TypeScript validation and frontend build).
- Subsequent global legal-document scope hardening is on code commit `5ddb4022d5723ca6908c89035c640d858abaf6da`; exact-head source verification run `47236336131` is **queued**, so this later change is not yet CI-verified.
- Previous exact-head GitHub Pages PR workflow: build **success**, deployment job **skipped** as intended for pull requests.
- After subsequent P4 commits, exact-head checks must be re-read for the latest SHA before claiming CI success.

## Not yet tested

- Registered platform-root positive access in an isolated environment.
- Non-root and anonymous negative access against the deployed new Edge Function.
- Revocation during an active console session.
- End-to-end business rename/deactivate/restore against synthetic businesses.
- Membership text-ID SQL proposal execution.
- Browser E2E, mobile breakpoints and accessibility audit.
- Performance under large tenant/membership counts.

## Test boundary

Static contract tests prove source properties, not live authorization or production behaviour. No positive root test identity exists in DEMO at the inspection checkpoint, and the new Edge Function has not been deployed there.
