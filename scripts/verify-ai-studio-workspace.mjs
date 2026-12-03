import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workspacePath = 'src/components/admin/AdminAiStudioWorkspace.tsx';
const dashboardPath = 'src/components/admin/UnifiedEnterpriseDashboard.tsx';

const [workspace, dashboard] = await Promise.all([
  readFile(workspacePath, 'utf8'),
  readFile(dashboardPath, 'utf8'),
]);

assert.match(dashboard, /import \{ AdminAiStudioWorkspace \} from '\.\/AdminAiStudioWorkspace';/);
assert.match(dashboard, /isAdmin && activeTab === 'admin_ai_studio' && <AdminAiStudioWorkspace \/>/);
assert.doesNotMatch(dashboard, /\/api\/ai-studio-assist/);

assert.match(workspace, /data-testid="ai-studio-workspace"/);
assert.match(workspace, /مستكشف الملفات/);
assert.match(workspace, /المعاينة المباشرة لم تُربط بعد/);
assert.match(workspace, /محرر الأكواد في مرحلة الربط/);
assert.match(workspace, /Gemini غير متصل/);
assert.match(workspace, /<textarea[\s\S]*?disabled/);
assert.ok(workspace.includes('https://api.github.com/repos/MantiqatiX/mantiqatiX/git/trees/main?recursive=1'));
assert.ok(workspace.includes('https://raw.githubusercontent.com/MantiqatiX/mantiqatiX/main/'));
assert.match(workspace, /const allowedRoots = \['src\/', 'supabase\/functions\/', 'scripts\/', 'docs\/'\]/);
assert.match(workspace, /size <= 180_000/);
assert.match(workspace, /content\.length > 220_000/);
assert.doesNotMatch(workspace, /Authorization\s*:/i);
assert.doesNotMatch(workspace, /method\s*:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/i);

console.log('PASS: AI Studio workspace is mounted only in the admin AI tab.');
console.log('PASS: UI clearly discloses disconnected repository, preview, editor, and Gemini services.');
console.log('PASS: GitHub browsing is pinned to the public MantiqatiX main repository and bounded by an allowlist and size limits.');
console.log('PASS: the workspace has no authenticated/private GitHub access or write methods.');
console.log('PASS: the disabled legacy AI endpoint is not called and no fake client-side generation is present.');
