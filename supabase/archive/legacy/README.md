# Legacy schema archive

`20261110_mantiqatix_master_production_schema.sql` was moved here from `supabase/migrations/` without changing its contents.

It is not an applied Production migration version in the live `supabase_migrations.schema_migrations` ledger. Its eight-digit filename prefix is not one of the 328 applied 14-digit versions, and its legacy schema does not match the current Production schema.

Keep this file as a historical source artifact only. Do not run it with `supabase db push`, `supabase db reset`, or against Production. The active migration chain is represented by the 328 ledger-matched files under `supabase/migrations/`.
