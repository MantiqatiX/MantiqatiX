# Matrimony Production/DEMO parity and lifecycle review — 2026-12-04

## Production findings

The Production tables `matrimony_profiles`, `matrimony_requests`, and `matrimony_contact_unlocks` currently have authenticated SELECT, INSERT, UPDATE and DELETE table privileges. RLS policies therefore provide the only row-level boundary.

Production's `matrimony_profiles_select` policy currently permits every non-anonymous authenticated user to read profile rows. The table includes `wali_contact_phone` and `direct_contact_phone`. Production currently has zero matrimony profile, request and contact-unlock rows, so this is a future-user privacy exposure rather than an observed historical disclosure.

Production does not currently contain the RC447/RC448 matrimony discovery/request lifecycle RPCs. It still relies on direct authenticated table DML for requests and unlocks. The current `matrimony_requests_update` policy permits either party to update the row and does not enforce a recipient-only acceptance transition; a sender can potentially self-assert `ACCEPTED_MUTUAL` and then create an unlock. The current contact-unlock insert policy checks that status, but does not independently prove that the recipient accepted it.

## DEMO parity

DEMO already has a different, more restricted matrimony baseline:
- `matrimony_profiles_select` is owner-only.
- Direct authenticated INSERT/UPDATE/DELETE on `matrimony_requests` and `matrimony_contact_unlocks` is revoked.
- The RC447/RC448 discovery/request lifecycle RPCs exist, but their current ACL is service_role-only and their anonymous check defaults a missing `is_anonymous` claim to false. They are not an exact Production-equivalent test target.

The new lifecycle proposal preserves the RC447/RC448 architecture while tightening each user-facing RPC to require an explicit `is_anonymous = false` claim and granting execution to authenticated users only after the actor-bound checks. It also retains the safe public discovery projection, request state machine, mutual-contact unlock, duplicate guards and profile verification trigger.

## Test execution note

A prior DEMO DDL test initially included the proposal's internal COMMIT and therefore committed its policy changes. This was immediately corrected by restoring the original DEMO policy names/expressions and dropping the two temporary helper functions. Read-back confirmed:
- the original profile/request/unlock policy counts and names were restored;
- both temporary helper functions are absent;
- the new profile policy is absent;
- the pre-existing DEMO RC447/RC448 RPCs remain with their original service_role-only ACL and legacy anonymous-claim guard.

The complete current privacy + lifecycle proposals were then re-run in DEMO inside an outer transaction after stripping the proposal-level BEGIN/COMMIT lines. DDL compilation succeeded, and post-ROLLBACK read-back confirmed no new helper/policy/trigger/index changes persisted. Production was never modified.

## Release requirements

1. Apply privacy policy + lifecycle RPC proposals together in a Production-equivalent staging clone.
2. Test profile owner, unrelated confirmed user, registered platform root, anonymous user, request sender, recipient, and unrelated user.
3. Prove the sender cannot accept their own request; only the target profile owner can accept/reject.
4. Prove direct request/unlock DML is denied and the RPC flow is idempotent.
5. Prove discovery never returns contact phone fields; contact retrieval returns them only after mutual acceptance and a persisted unlock.
6. Reconcile Production migration history and obtain explicit release approval before any Production DDL.
