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
assert.doesNotMatch(workspace, /\bfetch\s*\(/);

console.log('PASS: AI Studio workspace is mounted only in the admin AI tab.');
console.log('PASS: UI clearly discloses disconnected repository, preview, editor, and Gemini services.');
console.log('PASS: the disabled legacy AI endpoint is not called and no fake client-side generation is present.');
