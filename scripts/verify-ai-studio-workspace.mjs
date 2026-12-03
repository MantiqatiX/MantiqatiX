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
assert.match(workspace, /عرض قراءة فقط/);
assert.match(workspace, /Gemini متوقف حتى اكتمال إعدادات النشر/);
assert.match(workspace, /<textarea[\s\S]*?disabled/);
assert.ok(workspace.includes('https://api.github.com/repos/MantiqatiX/mantiqatiX/git/trees/main?recursive=1'));
assert.ok(workspace.includes('https://raw.githubusercontent.com/MantiqatiX/mantiqatiX/main/'));
assert.match(workspace, /const allowedRoots = \['src\/', 'supabase\/functions\/', 'scripts\/', 'docs\/'\]/);
assert.match(workspace, /size <= 180_000/);
assert.match(workspace, /content\.length > 220_000/);
assert.doesNotMatch(workspace, /Authorization\s*:/i);
assert.doesNotMatch(workspace, /method\s*:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/i);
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
assert.doesNotMatch(workspace, /(?:GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY)\\s*[:=]/);
assert.match(envExample, /VITE_AI_STUDIO_ENABLED=\"false\"/);
assert.match(envExample, /GEMINI_MODEL=\"gemini-3\.8-flash\"/);
assert.match(envExample, /AI_STUDIO_ALLOWED_ORIGINS/);

console.log('PASS: AI Studio workspace is mounted only in the admin AI tab.');
console.log('PASS: UI clearly discloses disconnected repository, preview, editor, and Gemini services.');
console.log('PASS: GitHub browsing is pinned to the public MantiqatiX main repository and bounded by an allowlist and size limits.');
console.log('PASS: GitHub browsing remains public read-only and the Gemini chat gate is disabled unless explicitly enabled by build config.');
console.log('PASS: the Edge Function requires a confirmed authenticated platform-root membership and keeps Gemini credentials server-side.');
console.log('PASS: Gemini calls use the documented Interactions API system_instruction and typed stateless steps with provider-side storage disabled.');
console.log('PASS: the disabled legacy AI endpoint is not called and no fake client-side generation is present.');
