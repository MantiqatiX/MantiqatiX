# MANTIQATIX ENTERPRISE R7 — RECOVERY & DISASTER RUNBOOK
**Business Continuity, Backup Verification, and Emergency Restoration Procedures**
*RPO Target: < 5 Minutes | RTO Target: < 15 Minutes*

---

## 1. Automated & Manual Backup Procedures

### 1.1 Local Production Database Snapshot
- **Path:** `.data/production-live-db.json`
- **Mechanism:** Every state change triggers an atomic write to disk.
- **Export Action:** Super Admin Dashboard -> "النسخ الاحتياطي واستعادة قاعدة البيانات" -> "تنزيل ملف النسخة الاحتياطية (.json)" or via API call.

### 1.2 Supabase PostgreSQL Cloud Backups
- Point-in-time recovery (PITR) is managed on the Supabase dashboard under Project Settings -> Backups.

---

## 2. Emergency Recovery Runbook

### Scenario A: Local Database JSON Corruption or File System Failure
1. **Diagnosis:** Server reports JSON parsing error on startup.
2. **Action:**
   - Execute fallback restore from the latest JSON snapshot:
     ```bash
     cp .data/production-live-db.json.bak .data/production-live-db.json
     ```
   - Alternatively, pull cloud state from Supabase:
     ```bash
     curl -X POST http://localhost:3000/api/supabase/pull
     ```
3. **Verification:** Inspect `/api/health` and verify business counts.

### Scenario B: Cloud Network Partition (Supabase Outage)
1. **Diagnosis:** Supabase status reports connection timeout.
2. **Action:** The system operates in **Resilient Local Mode** without crashing. Public catalog browsing, cart additions, and local order logs continue uninterrupted.
3. **Recovery:** Once connectivity is restored, trigger `POST /api/supabase/sync` to reconcile pending events.
