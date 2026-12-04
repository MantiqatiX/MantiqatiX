# R7 Archive and New-production-code Reconciliation — 2026-12-04

## Inputs inspected

- Uploaded archive: `bizcatalog-manager (11).zip`
- SHA-256: `210da1638eb9b1f02c9db9d27ff5ef14d22bd497fec8b2fc8d9ada0f98df2d8b`
- Uploaded operating directive: `الامر-التقني.txt`
- SHA-256: `b51078e5aa164067c46347fd327c7230c5968f3cd36df5a354691504a3364ee2`
- AI Studio project metadata: `e1f944a4-772e-480a-b554-0777f7e9bc47`
- Application repository main inspected at `9545aed734a3eb55f09543684721167218f2a37c`.
- Reuse repository `MantiqatiX/New-production-code` main inspected at `c796c0b3c3d2fe70c0aead73d67bb53af9e15f12`.

## R7 archive contents and limits

The ZIP contains a React 19 / Vite 8 frontend, an Express 4 server in `server.ts`, an Android WebView wrapper, 15 test source files, and one SQL migration file. It contains `.env.example`, but no actual `.env`, `.data/production-live-db.json`, or `node_modules` directory.

The R7 continuation report describes a dual-engine architecture with a local JSON store treated as authoritative. The archive's `.gitignore` excludes `.data/`. The package manifest defines `build` and `lint`, but no test script; its test source files therefore do not by themselves prove the reported 99/99 test result. The archive migration contains seven `CREATE TABLE` statements, not the eleven tables claimed by the release report. The extracted archive could not be installed in this execution environment because npm registry DNS resolution failed; no fresh build or unit-test pass is claimed for this ZIP.

## Reuse-library relationship

`New-production-code/templates/mantiqatix-core` is an explicitly quarantined reference import, not a replacement application. Its provenance document records pinned source revisions and says it is not a complete frontend/backend/database import. The current application integration map (PR #161) correctly retains newer application catalog-admin and public-directory implementations instead of downgrading to older reference snapshots.

## Safe reuse decisions

- Preserve R7 UI and domain logic as reference material. Port individual components only after matching their current Supabase data contracts and dependencies.
- Do not copy the R7 local-JSON dual-engine runtime into Production. Current application `main` deliberately blocks the legacy Express/local-JSON production runtime until Supabase-authoritative runtime migration and route authorization verification are complete.
- Do not apply the R7 SQL migration to Production. It is older than the current live schema and does not reconcile the live migration ledger.
- Do not replace current `catalog-admin`, `public-catalog-directory`, membership or private platform-admin authorization with older snapshots.
- Keep the New-production-code repository and its vendor/reference snapshots unchanged.

## P4 integration checkpoint

- PR #157 adds the separate private-registry-gated Super Admin console to the actual GitHub Pages entrypoint.
- Business rename/deactivate/restore is routed through the existing `mnty_platform_admin_manage_business` SECURITY DEFINER RPC; the Edge Function itself does not perform direct table writes.
- Membership changes remain blocked because the live membership ID column is text and contains legacy non-UUID identifiers, while the existing mutation RPC accepts UUID.
- Subscription, legal-content and taxonomy writes remain blocked until verified server-side admin contracts are available.
- R7 commission and backup screens are not imported as working production controls: their source uses the legacy AppContext/Express/local-JSON model. The live `mnty_commission_rule_drafts` RPC also authorizes using membership `SUPER_ADMIN`/tenant-role labels rather than the private platform-admin registry, so it is not accepted as a platform-root commission write contract. Subscription payment-intent creation is a checkout flow, not an admin subscription-management contract.
- No Production database, Auth, RLS, grants, secrets, Edge Functions or records were changed.

## Next source-driven work

1. Finish exact-head CI for PR #157 and review the RPC wrapper.
2. Build a schema-compatible membership administration RPC proposal only after migration provenance reconciliation.
3. Add isolated authorization tests for positive root, non-root, anonymous and revoked-root sessions.
4. Continue mapping R7 merchant/admin screens to current app components, reusing only domain/UI logic whose schema and security contracts match.
5. Keep the legacy Express runtime blocked in Production until its complete authorization and persistence path is independently replaced and verified.
