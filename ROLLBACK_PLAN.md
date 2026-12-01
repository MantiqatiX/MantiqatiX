# MantiqatiX Enterprise R7 — Production Rollback Plan & Disaster Recovery Runbook

## 1. Objective
This document outlines the step-by-step rollback and recovery procedure for the MantiqatiX Enterprise R7 platform in the event of any unexpected runtime failure, deployment anomaly, or database migration conflict during or after production release.

---

## 2. Rollback Triggers
A rollback or recovery action must be initiated if:
1. Critical API routes (such as `/api/production-state` or `/api/supabase/status`) return unhandled 500 errors.
2. User authentication (Google GMAIL or role-based sessions) experiences persistent lockout.
3. Database synchronization or local authoritative fallback fails to persist merchant and customer transactions.

---

## 3. Step-by-Step Rollback Procedure

### Step 3.1: Stop Running Processes & Server
Terminate any active Node.js server processes safely:
```bash
pkill -f node
```

### Step 3.2: Restore Local Authoritative Production State Backup
If local JSON production state (`.data/production-live-db.json`) requires restoration from the secure offline backup archive:
1. Locate the latest verified backup snapshot in secure off-git storage or backup archives.
2. Restore the backup file to `.data/production-live-db.json`.
3. Verify file integrity and JSON parsing validity.

### Step 3.3: Revert Git Head to Last Stable Tag (v6.x or v7.0.0 Pre-Tag)
If a code-level rollback is necessary:
```bash
git reset --hard v7.0.0
```
*(Or reset to the prior stable commit hash if rolling back the release candidate).*

### Step 3.4: Verify Supabase Cloud Connection & RLS Policies
1. Confirm Supabase environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are correctly populated in server secrets.
2. Test connection status via:
   ```bash
   curl -s http://localhost:3000/api/supabase/status
   ```

### Step 3.5: Restart Development / Production Node.js Server
Start the Express server with Vite middleware in production/development mode:
```bash
npm run build
npm start
```

---

## 4. Verification After Recovery
1. Run test suite to ensure 100% pass rate:
   ```bash
   npx tsx --test src/utils/*.test.ts
   ```
2. Verify HTTP 200 health check response:
   ```bash
   curl -s http://localhost:3000/api/health
   ```
