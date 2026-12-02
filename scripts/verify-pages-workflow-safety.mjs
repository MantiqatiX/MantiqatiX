import fs from 'node:fs';

const workflow = fs.readFileSync('.github/workflows/deploy-github-pages.yml', 'utf8');

const required = [
  "VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED: ${{ github.ref == 'refs/heads/main' && github.event_name != 'pull_request' && vars.VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED || 'false' }}",
  "VITE_PUBLIC_DIRECTORY_CORS_VERIFIED: ${{ github.ref == 'refs/heads/main' && github.event_name != 'pull_request' && vars.VITE_PUBLIC_DIRECTORY_CORS_VERIFIED || 'false' }}",
  "VITE_SUPABASE_ANON_KEY: ${{ github.ref == 'refs/heads/main' && github.event_name != 'pull_request' && secrets.VITE_SUPABASE_ANON_KEY || '' }}",
  "if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'",
];

const missing = required.filter((entry) => !workflow.includes(entry));
if (missing.length) {
  throw new Error('PAGES_WORKFLOW_RELEASE_GATE_MISSING: ' + missing.join(' | '));
}

const unsafeExpressions = [
  "github.event_name == 'pull_request' && '' || secrets.VITE_SUPABASE_ANON_KEY",
  "VITE_SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];
const unsafe = unsafeExpressions.filter((entry) => workflow.includes(entry));
if (unsafe.length) {
  throw new Error('PAGES_WORKFLOW_SECRET_EXPOSURE_RISK: ' + unsafe.join(' | '));
}

console.log('PAGES_WORKFLOW_SAFETY=PASS; only main non-PR builds can receive the public anon key and launch flags.');
