import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workspacePath = 'src/components/admin/AdminAiStudioWorkspace.tsx';
const dashboardPath = 'src/components/admin/UnifiedEnterpriseDashboard.tsx';
const edgeFunctionPath = 'supabase/functions/ai-studio-assist/index.ts';
const envExamplePath = '.env.example';

const [workspace, dashboard, edgeFunction, envExample] = await Promise.all([
  readFile(workspacePath, 'utf8'),
  readFile(dashboardPath, 'utf8'),
  readFile(edgeFunctionPath, 'utf8'),
  readFile(envExamplePath, 'utf8'),
]);

assert.match(dashboard, /import \{ AdminAiStudioWorkspace \} from '\.\/AdminAiStudioWorkspace';/);
assert.match(dashboard, /isAdmin && activeTab === 'admin_ai_studio' && <AdminAiStudioWorkspace \/>/);
assert.doesNotMatch(dashboard, /\/api\/ai-studio-assist/);

assert.match(workspace, /data-testid="ai-studio-workspace"/);
assert.match(workspace, /مستكشف الملفات/);
assert.match(workspace, /المعاينة المباشرة لم تُربط بعد/);
assert.match(workspace, /تحرير محلي/);
assert.match(workspace, /value=\{draftContent\}/);
assert.match(workspace, /مراجعة المسودة المحلية/);
assert.match(workspace, /المسودة محفوظة في ذاكرة الصفحة فقط/);
assert.match(workspace, /Gemini متوقف حتى اكتمال إعدادات النشر/);
assert.ok(workspace.includes('https://api.github.com/repos/MantiqatiX/mantiqatiX/git/trees/main?recursive=1'));
assert.ok(workspace.includes('https://raw.githubusercontent.com/MantiqatiX/mantiqatiX/main/'));
assert.match(workspace, /const allowedRoots = \['src\/', 'supabase\/functions\/', 'scripts\/', 'docs\/'\]/);
assert.match(workspace, /size <= 180_000/);
assert.match(workspace, /content\.length > 220_000/);
assert.doesNotMatch(workspace, /Authorization\s*:/i);
assert.doesNotMatch(workspace, /method\s*:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/i);
assert.doesNotMatch(workspace, /(?:GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY)\s*[:=]/);
assert.match(workspace, /VITE_AI_STUDIO_ENABLED === 'true'/);
assert.match(workspace, /supabase\.functions\.invoke\('ai-studio-assist'/);

assert.match(edgeFunction, /service\.auth\.getUser\(token\)/);
assert.match(edgeFunction, /some\(isPlatformRootMembership\)/);
assert.match(edgeFunction, /GEMINI_API_KEY/);
assert.match(edgeFunction, /gemini-3\.8-flash/);
assert.match(edgeFunction, /generativelanguage\.googleapis\.com\/v1beta\/interactions/);
assert.match(edgeFunction, /store: false/);
assert.match(edgeFunction, /system_instruction: SYSTEM_INSTRUCTION/);
assert.match(edgeFunction, /generation_config: \{ max_output_tokens: 4096 \}/);
assert.doesNotMatch(edgeFunction, /Access-Control-Allow-Origin['"]?\s*:\s*['"]\*['"]/);
assert.match(edgeFunction, /SUPABASE_SERVICE_ROLE_KEY/);

assert.match(envExample, /VITE_AI_STUDIO_ENABLED="false"/);
assert.match(envExample, /GEMINI_MODEL="gemini-3\.8-flash"/);
assert.match(envExample, /AI_STUDIO_ALLOWED_ORIGINS/);

console.log('PASS: AI Studio workspace is mounted only in the admin AI tab.');
console.log('PASS: local code drafts and review exist without any GitHub write operation.');
console.log('PASS: GitHub browsing is pinned to the public MantiqatiX main repository and bounded by an allowlist and size limits.');
console.log('PASS: browser code contains no Gemini or Supabase service-role secret values.');
console.log('PASS: the Gemini assistant is disabled unless explicitly enabled by build config.');
console.log('PASS: the Edge Function requires confirmed authenticated platform-root membership and keeps provider credentials server-side.');
console.log('PASS: Gemini uses the documented Interactions API system_instruction and typed stateless steps with store:false.');
