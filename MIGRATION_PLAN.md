# MANTIQATIX ENTERPRISE R7 — DATABASE MIGRATION & RECONCILIATION PLAN
**Zero-Downtime, Non-Destructive Cloud PostgreSQL Migration Runbook**
*Target: Supabase Project `moyhiluyhjsujhwlyweuu` | Policy: Zero Data Deletion*

---

## 1. Migration Protocol & Principles

1. **Non-Destructive Execution (`IF NOT EXISTS`):**
   - All SQL statements use idempotent clauses (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
   - Zero `DROP TABLE` or `DROP COLUMN` commands are ever permitted.
2. **Dual-Engine State Synchronization:**
   - Active database state is maintained securely in `.data/production-live-db.json` on the server.
   - When connecting to Supabase, data is synchronized via `POST /api/supabase/sync` using upsert (`ON CONFLICT (id) DO UPDATE`).
3. **Rollback Plan:**
   - Prior to executing schema upgrades, an automated atomic JSON export of `.data/production-live-db.json` is generated.
   - If a cloud migration causes unexpected constraints or downtime, the server reverts to the local encrypted production engine instantly with zero user impact.

---

## 2. Step-by-Step Migration Execution

```
[Phase 1: Verification]
  1. Inspect Supabase project status via GET /api/supabase/status.
  2. Confirm latency and database connectivity.

[Phase 2: Schema Application]
  1. In Supabase Dashboard (SQL Editor), load `supabase/migrations/20261110_mantiqatix_master_production_schema.sql`.
  2. Execute DDL script (creates 11 tables, indexes, and triggers).
  3. Verify tables creation and RLS enablement.

[Phase 3: Seed & Initial Data Push]
  1. Trigger POST /api/supabase/sync from Super Admin Dashboard or curl.
  2. 26 official initial businesses, product catalogs, and wallets synced.
  3. Verify count of synced records in GET /api/supabase/status probe.

[Phase 4: Two-Way Verification]
  1. Test order creation: confirm live_orders row created in both engines.
  2. Verify RLS isolation by attempting unauthorized cross-tenant query.
```
