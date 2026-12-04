import fs from 'node:fs';

const workflow = fs.readFileSync('.github/workflows/deploy-github-pages.yml', 'utf8');

const required = [
  "VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED: ${{ steps.public_directory_live.outputs.launch_enabled || 'false' }}",
  "VITE_PUBLIC_DIRECTORY_CORS_VERIFIED: ${{ steps.public_directory_live.outputs.cors_verified || 'false' }}",
  "run: node scripts/verify-public-directory-live.mjs",
  "PUBLIC_DIRECTORY_FAIL_CLOSED: 'true'",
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
  "vars.VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED",
  "vars.VITE_PUBLIC_DIRECTORY_CORS_VERIFIED",
];
const unsafe = unsafeExpressions.filter((entry) => workflow.includes(entry));
if (unsafe.length) {
  throw new Error('PAGES_WORKFLOW_SECRET_EXPOSURE_RISK: ' + unsafe.join(' | '));
}


const deployStart = workflow.indexOf('  deploy:');
const deploySection = deployStart >= 0 ? workflow.slice(deployStart) : '';
const stepsStart = deploySection.indexOf('    steps:');
const deployPermissions = stepsStart >= 0 ? deploySection.slice(0, stepsStart) : '';
const checkoutIndex = deploySection.indexOf("uses: actions/checkout@v4");
const deployIndex = deploySection.indexOf("uses: actions/deploy-pages@v4");
const deployedAssetCheck = "run: node scripts/verify-pages-deployed-assets.mjs";
if (!deployPermissions.includes("contents: read") || checkoutIndex < 0 || deployIndex < 0 || checkoutIndex > deployIndex || !deploySection.includes(deployedAssetCheck)) {
  throw new Error("PAGES_DEPLOY_ASSET_CHECKOUT_MISSING: deploy job must have contents:read and checkout source before asset verification");
}

console.log('PAGES_WORKFLOW_SAFETY=PASS; only the live canonical-origin OPTIONS + GET smoke test can enable public directory data.');
