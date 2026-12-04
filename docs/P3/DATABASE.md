# P3 Database

No database schema or migration is introduced by this P3 continuation checkpoint.

Live employee tables and RPCs were inspected in prior read-only audits, but the exact original migration provenance remains unresolved. The snapshot at `docs/reference/live-production-employee-module/employee_module_reference_snapshot_20261203.md` is reference-only and must not be replayed as a migration.

Do not create replacement tables/RPCs or alter triggers/grants until historical migration provenance and Production/DEMO parity are reconciled. The activation legal-gate SQL currently tracked in PR #155 is a proposal, not an approved migration.
