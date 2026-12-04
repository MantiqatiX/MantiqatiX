# P5 Purchase Orders — Testing
## Evidence from current execution
- Earlier baseline verification recorded 55/55 P5 SQL/Edge source-contract checks and 7/7 initial client/access checks passing.
- Added 7 lookup RPC contract checks and 3 workspace regression checks after that baseline; these latest additions have not been run locally or in GitHub Actions.
- The earlier 6/6 Edge Function syntax check predates the new lookup Edge Function; current seven-function syntax validation remains pending.
- Added a regression assertion for both `SUBMITTED` and `PENDING_APPROVAL`; this new assertion has not yet been executed.
- Added a regression assertion that line/receipt idempotency keys are rotated only after the corresponding detail refresh succeeds; this assertion has not yet been executed.
- Exact latest PR head has no GitHub Actions run recorded at the time of this report.

## Not executed
- React component/browser tests and responsive viewport coverage.
- Accessibility audit against a running application.
- PostgreSQL compilation/application of the proposals.
- Authenticated RLS tests using users from different tenants and branches.
- Concurrent receipt and retry/fault-injection tests against PostgreSQL.
- Production build/typecheck for the complete repository.

A passing source-contract test is not equivalent to a database or browser integration test.

- Static branch read-back verified all seven P5 Edge Functions now validate caller-provided request IDs against the 1–64 character allowlist and no longer use the unbounded initializer.
- Added a contract test for this boundary; test execution remains pending.
