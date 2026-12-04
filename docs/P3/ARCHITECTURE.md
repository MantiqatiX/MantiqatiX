# P3 Architecture

## Identity and authorization flow

1. Supabase Auth establishes the user's identity and session.
2. The application may display the user's own profile fields from Auth metadata.
3. Caller-scoped membership records are retrieved using the existing server/database RPC contract.
4. The UI may present authorized workspaces, but selected workspace state is never an authorization credential.
5. Protected operations revalidate identity, tenant/business/branch scope and permission on the server/database for every request.
6. Platform-admin privileges require the existing private registry-backed authorization path; profile metadata and membership role labels cannot grant platform-root status.

## Main components

- Auth UI: `src/components/auth/LoginModal.tsx`
- Profile UI: `src/components/auth/SupabaseUserProfilePanel.tsx`
- Profile normalization: `src/lib/supabaseUserProfile.ts`
- Membership normalization: `src/lib/supabaseMemberships.ts`
- Employee RPC client: `src/lib/businessEmployeesClient.ts`
- Employee UI: `src/components/public/BusinessEmployeesPanel.tsx`

## Trust boundaries

Auth user metadata is mutable by its owner. Treat it as display/contact data only. Treat RPC responses as untrusted presentation data after the server has enforced caller scope. Never make client role state, URL parameters or local storage authoritative.
