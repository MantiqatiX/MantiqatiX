# P3 Security

- Identity: Supabase Auth user ID, revalidated before sensitive profile writes.
- Profile metadata: display name and phone only; no role, tenant, business, branch or permission inference.
- Email changes: not implemented in this slice; require a separate confirmation workflow.
- Phone: unverified contact field, not an authentication factor.
- Membership: caller-scoped server/RPC response; browser selection does not confer access.
- Employee writes: use existing scoped RPCs only; no direct browser table CRUD.
- Privileged roles: platform-admin registry and server-side authorization only.
- Feature gate: `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false` in the public Pages build. Keep fail-closed.
- Activation legal gate and historical migration source are unresolved; employee activation must remain unreleased.
- No production schema/Auth/RLS/grant/provider changes are authorized by this documentation branch.
