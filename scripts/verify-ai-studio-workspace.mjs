import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workspacePath = 'src/components/admin/AdminAiStudioWorkspace.tsx';
const enginePath = 'src/lib/aiStudioWorkspaceEngine.ts';
const dashboardPath = 'src/components/admin/UnifiedEnterpriseDashboard.tsx';
const edgeFunctionPath = 'supabase/functions/ai-studio-assist/index.ts';
const envExamplePath = '.env.example';

const [workspace, engine, dashboard, edgeFunction, envExample] = await Promise.all([
  readFile(workspacePath, 'utf8'),
  readFile(enginePath, 'utf8'),
  readFile(dashboardPath, 'utf8'),
  readFile(edgeFunctionPath, 'utf8'),
  readFile(envExamplePath, 'utf8'),
]);

assert.match(dashboard, /import \{ AdminAiStudioWorkspace \} from '\.\/AdminAiStudioWorkspace';/);
assert.match(dashboard, /isAdmin && activeTab === 'admin_ai_studio' && <AdminAiStudioWorkspace \/>/);
assert.doesNotMatch(dashboard, /\/api\/ai-studio-assist/);

assert.match(workspace, /data-testid="ai-studio-workspace"/);
assert.match(workspace, /type MobilePane = 'files' \| 'workspace' \| 'assistant'/);
assert.match(workspace, /تنقل مساحة التطوير على الهاتف/);
assert.match(workspace, /filesPanelWidth/);
assert.match(workspace, /assistantPanelWidth/);
assert.match(workspace, /role="separator"/);
assert.match(workspace, /aria-valuemin=\{196\}/);
assert.match(workspace, /aria-valuemax=\{420\}/);
assert.match(workspace, /aria-valuemin=\{276\}/);
assert.match(workspace, /aria-valuemax=\{480\}/);
assert.match(workspace, /onPointerDown=\{\(event\) => startPanelResize/);
assert.match(workspace, /onPointerMove=\{updatePanelResize\}/);
assert.match(workspace, /onKeyDown=\{\(event\) => adjustPanelWidthByKeyboard/);
assert.match(workspace, /studio-files-width/);
assert.match(workspace, /studio-assistant-width/);
assert.match(workspace, /conversationSearch/);
assert.match(workspace, /beginConversationRename/);
assert.match(workspace, /saveConversationRename/);
assert.match(workspace, /deleteConversation/);
assert.match(workspace, /pendingDeleteConversationId/);
assert.match(workspace, /إعادة تسمية/);
assert.match(workspace, /حذف المحادثة محلياً/);
assert.match(workspace, /localFilesPanelWidthKey/);
assert.match(workspace, /localAssistantPanelWidthKey/);
assert.match(workspace, /readLocalPanelWidth/);


assert.match(workspace, /startNewConversation/);
assert.match(workspace, /selectConversation/);


assert.match(workspace, /mobilePane === 'workspace' \? 'flex' : 'hidden'/);
assert.match(workspace, /mobilePane === 'assistant' \? 'flex' : 'hidden'/);
assert.match(workspace, /mobilePane === 'files' \? 'flex' : 'hidden'/);
assert.match(workspace, /previewFullscreen/);
assert.match(workspace, /إنهاء ملء الشاشة \(Esc\)/);
assert.match(workspace, /event\.key === 'Escape'/);
assert.match(workspace, /Maximize2/);
assert.match(workspace, /Minimize2/);


assert.match(workspace, /مستكشف الملفات/);
assert.match(workspace, /buildRepositoryTree/);
assert.match(workspace, /RepositoryTreeNode/);
assert.match(workspace, /aria-expanded=\{expanded\}/);
assert.match(workspace, /role="tablist" aria-label="الملفات المفتوحة"/);
assert.match(workspace, /closeRepositoryFile/);
assert.match(workspace, /editorLineCount/);
assert.match(workspace, /editorScrollTop/);
assert.match(workspace, /onScrollPositionChange=\{setEditorScrollTop\}/);
assert.match(workspace, /Array\.from\(\{ length: editorLineCount \}/);
assert.match(workspace, /setMobilePane\('workspace'\)/);
assert.match(workspace, /معاينة HTML حقيقية داخل Sandbox معزول/);
assert.match(workspace, /sandbox="allow-scripts"/);
assert.doesNotMatch(workspace, /allow-same-origin/);
assert.match(workspace, /data-testid="ai-studio-sandbox-preview"/);
assert.match(workspace, /type WorkspaceSurface = 'preview' \\| 'code' \\| 'split' \\| 'changes'/);
assert.match(workspace, /surface === 'split'/);
assert.match(workspace, /معاينة المشروع/);
assert.match(workspace, /معاينة قديمة/);
assert.match(workspace, /previewSourcePath === selectedFile/);
assert.match(workspace, /title="معاينة HTML في وضع تقسيم المحرر"/);
assert.match(workspace, /previewContentSnapshot !== draftContent/);
assert.match(workspace, /previewFrameRef/);
assert.match(workspace, /previewTokenRef\.current = token/);
assert.match(workspace, /event\.source !== previewFrameRef\.current\?\.contentWindow/);
assert.match(workspace, /mantiqatix:preview-diagnostic/);
assert.match(workspace, /renderPreviewDiagnostics/);
assert.match(workspace, /تشخيصات المعاينة/);
assert.match(workspace, /previewDiagnostics\.slice\(-5\)/);
assert.match(engine, /diagnosticsToken\?: string/);
assert.match(engine, /window\.addEventListener\("error"/);
assert.match(engine, /window\.addEventListener\("unhandledrejection"/);
assert.match(engine, /parent\.postMessage/);


assert.match(workspace, /تحرير محلي/);
assert.match(workspace, /value=\{draftContent\}/);
assert.match(workspace, /مراجعة المسودة المحلية/);
assert.match(workspace, /مقترح Gemini — ينتظر موافقتك/);
assert.match(workspace, /قبول وإضافة للمسودة/);
assert.match(workspace, /تنزيل Patch/);
assert.match(workspace, /تنزيل الملف المعدل/);
assert.match(workspace, /رفض المقترح/);
assert.match(workspace, /localStorage\.getItem\(localDraftStorageKey\(path\)\)/);
assert.match(workspace, /value\.length <= 180_000/);
assert.match(workspace, /if \(content\.length > 180_000\) return false/);
assert.match(workspace, /maxLength=\{180000\}/);
assert.match(workspace, /localStorage\.setItem\(key, content\)/);
assert.match(workspace, /ملف مشروع محلي • احفظ التغييرات داخل المشروع|المصدر من main العامة • المسودة محفوظة محلياً على هذا المتصفح/);
assert.match(workspace, /pendingProposal\.before !== draftContent/);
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

const localProjectsPath = 'src/lib/aiStudioLocalProjects.ts';
const localProjectsTestsPath = 'src/lib/aiStudioLocalProjects.test.ts';
const conversationsPath = 'src/lib/aiStudioConversations.ts';
const conversationsTestsPath = 'src/lib/aiStudioConversations.test.ts';
const [localProjects, localProjectsTests, conversations, conversationsTests] = await Promise.all([
  readFile(localProjectsPath, 'utf8'),
  readFile(localProjectsTestsPath, 'utf8'),
  readFile(conversationsPath, 'utf8'),
  readFile(conversationsTestsPath, 'utf8'),
]);
assert.match(workspace, /مشاريعي المحلية/);
assert.match(workspace, /createLocalProject/);
assert.match(workspace, /renameActiveLocalProject/);
assert.match(workspace, /createLocalProjectFile/);
assert.match(workspace, /renameOrMoveProjectFile/);
assert.match(workspace, /removeLocalProjectFile/);
assert.match(workspace, /saveSelectedLocalProjectFile/);
assert.match(workspace, /LOCAL_PROJECT_FILE_PREFIX/);
assert.match(workspace, /const localReference = parseLocalProjectFileRef\(selectedFile\)/);
assert.match(workspace, /setFileContent\(localContent\)/);
assert.match(workspace, /setFileContent\(result.project\?\.files\[cleanPath\] \?\? ''\)/);
assert.match(workspace, /writeLocalDraft\(selectedFile, value, fileContent\)/);
assert.match(workspace, /localStorage\.setItem\(LOCAL_STUDIO_PROJECTS_KEY/);
assert.match(workspace, /localDraftStoragePrefix/);
assert.match(workspace, /otherDraftChars \+ content\.length > 400_000/);
assert.match(workspace, /setDraftContent\(readLocalDraft\(selectedFile\) \?\? localContent\)/);
assert.match(workspace, /setDraftContent\(readLocalDraft\(reference\) \?\? content\)/);
assert.match(workspace, /writeLocalDraft\(selectedFile, value, fileContent\)/);
assert.match(workspace, /pendingDraft/);
assert.match(workspace, /writeLocalDraft\(oldReference, originalContent, originalContent\)/);
assert.match(workspace, /writeLocalDraft\(selectedFile, draftContent, draftContent\)/);
assert.match(workspace, /editorShortcutsRef\.current\.save\(\)/);
assert.match(workspace, /editorShortcutsRef\.current\.format\(\)/);
assert.match(workspace, /window\.addEventListener\('keydown'/);
assert.match(workspace, /Control\+S Meta\+S/);
assert.match(workspace, /Control\+Shift\+F Meta\+Shift\+F/);
assert.match(workspace, /Ctrl\/⌘\+S حفظ/);
assert.match(workspace, /Ctrl\/⌘\+Shift\+F تنسيق/);
assert.match(workspace, /تم حفظ المسودة على هذا المتصفح فقط/);
assert.equal((workspace.match(/onClick=\{saveWorkspaceDraft\}/g) ?? []).length, 2);



assert.match(workspace, /حفظ المشروع/);
assert.match(localProjects, /LOCAL_STUDIO_MAX_PROJECTS = 12/);
assert.match(localProjects, /LOCAL_STUDIO_MAX_FILES = 100/);
assert.match(localProjects, /LOCAL_STUDIO_MAX_FILE_CHARS = 180_000/);
assert.match(localProjects, /isSafeLocalStudioPath/);
assert.match(localProjects, /renameOrMoveLocalStudioFile/);
assert.match(localProjects, /deleteLocalStudioFile/);
assert.match(localProjectsTests, /creates, saves, renames, moves and deletes project files/);
assert.match(localProjectsTests, /rejects unsafe paths and duplicate files/);
assert.match(localProjects, /buildLocalStudioProjectTree/);
assert.match(localProjects, /filterLocalStudioProjectTree/);
assert.match(localProjects, /hasLocalStudioPathCollision/);
assert.match(localProjectsTests, /rejects file and folder path collisions/);
assert.match(localProjectsTests, /rejects imported archives with file-folder path collisions/);

assert.match(localProjects, /\.keep/);
assert.match(localProjectsTests, /builds a nested local project tree and hides empty-folder markers/);
assert.match(localProjectsTests, /filters the project tree while retaining matching parent folders/);
assert.match(workspace, /renderLocalProjectTreeNode/);
assert.match(workspace, /createLocalProjectFolder/);
assert.match(workspace, /deleteLocalProjectFolder/);
assert.match(workspace, /localProjectSearch/);
assert.match(workspace, /بحث داخل ملفات المشروع/);

assert.match(workspace, /duplicateActiveLocalProject/);
assert.match(workspace, /exportActiveLocalProject/);
assert.match(workspace, /importLocalProjectFile/);
assert.match(workspace, /deleteActiveLocalProject/);
assert.match(workspace, /projectImportInputRef/);
assert.match(workspace, /حذف المشروع المحلي/);
assert.match(localProjects, /duplicateLocalStudioProject/);
assert.match(localProjects, /deleteLocalStudioProject/);
assert.match(localProjects, /exportLocalStudioProject/);
assert.match(localProjects, /importLocalStudioProject/);
assert.match(localProjects, /mantiqatix\.studio-project/);
assert.match(localProjectsTests, /exports and imports a local project archive/);
assert.match(localProjectsTests, /rejects invalid archives and unsafe imported file paths/);
assert.match(localProjectsTests, /deletes one local project and enforces project capacity/);
assert.match(workspace, /conversationScopeProjectId/);
assert.match(workspace, /readStudioAssistantConversations/);
assert.match(workspace, /writeStudioAssistantConversations/);
assert.match(workspace, /activeLocalProjectId, conversationScopeProjectId/);
assert.match(workspace, /readStudioAssistantConversations/);
assert.match(workspace, /writeStudioAssistantConversations/);
assert.match(conversations, /studioConversationsStorageKey/);
assert.match(conversations, /LEGACY_STUDIO_CONVERSATIONS_KEY/);
assert.match(conversations, /removeItem\(LEGACY_STUDIO_CONVERSATIONS_KEY\)/);
assert.match(conversationsTests, /migrates legacy global chats into the first project/);
assert.match(conversationsTests, /scoped conversations override legacy history/);
assert.match(conversations, /LEGACY_STUDIO_CONVERSATIONS_OWNER_KEY/);
assert.match(conversations, /migrationOwner = projectId \\|\\| "workspace"/);
assert.match(conversations, /releaseLegacyConversationMigration/);
assert.match(conversations, /if \(owner !== null && owner !== migrationOwner\) return \[\]/);
assert.match(conversations, /Fail closed: do not expose global history/);
assert.match(conversationsTests, /legacy history is claimed by the first project before any write/);
assert.match(conversationsTests, /legacy workspace history is not copied into a later project/);
assert.match(conversationsTests, /fails closed when a legacy conversation owner cannot be recorded/);
assert.match(workspace, /releaseLegacyConversationMigration\(window\.localStorage, activeLocalProject\.id\)/);

assert.match(conversations, /220_000/);
assert.match(conversations, /let remaining = 100_000/);
assert.match(conversations, /STUDIO_CONVERSATIONS_PREFIX/);
assert.match(conversations, /storage.setItem\(studioConversationsStorageKey/);
assert.match(workspace, /حفظ محلي على هذا المتصفح فقط|سجل المحادثات/);
assert.match(workspace, /isPreviewableHtml\(selectedFile, draftContent\)/);




const syntaxPath = 'src/lib/aiStudioSyntax.ts';
const syntaxTestsPath = 'src/lib/aiStudioSyntax.test.ts';
const syntaxEditorPath = 'src/components/admin/SyntaxHighlightedEditor.tsx';
const [syntaxEngine, syntaxTests, syntaxEditor] = await Promise.all([
  readFile(syntaxPath, 'utf8'),
  readFile(syntaxTestsPath, 'utf8'),
  readFile(syntaxEditorPath, 'utf8'),
]);
assert.match(workspace, /import \{ SyntaxHighlightedEditor \} from '\.\/SyntaxHighlightedEditor'/);
assert.match(workspace, /<SyntaxHighlightedEditor/);
assert.match(workspace, /onScrollPositionChange=\{setEditorScrollTop\}/);
assert.match(syntaxEngine, /function escapeHtml/);
assert.match(syntaxEngine, /highlightSourceCode/);
assert.match(syntaxEngine, /escapeHtml\(token\)/);
assert.match(syntaxEditor, /dangerouslySetInnerHTML=\{\{ __html: highlighted \}\}/);
assert.match(syntaxEditor, /text-transparent caret-slate-100/);
assert.match(syntaxTests, /escapes hostile source in every language mode/);
assert.match(workspace, /formatSourceCode/);
assert.match(workspace, /canFormatSelectedSource/);
assert.match(workspace, /تنسيق JSON/);
assert.match(workspace, /formattingError/);
assert.match(syntaxEngine, /export function formatSourceCode/);
assert.match(syntaxEngine, /JSON\.stringify\(parsed, null, 2\)/);
assert.match(syntaxTests, /formats valid JSON with stable two-space indentation/);
assert.match(syntaxTests, /rejects invalid or unsupported input/);
assert.match(syntaxEngine, /formatConservativeHtml/);
assert.match(syntaxEngine, /HTML_VOID_TAGS/);
assert.match(syntaxEngine, /reason: "invalid_html"/);
assert.match(syntaxEngine, /whitespace-sensitive elements/);
assert.match(syntaxTests, /conservatively indents HTML-only lines/);
assert.match(syntaxTests, /preserves CRLF line endings when formatting HTML/);
assert.match(syntaxTests, /rejects malformed nesting and whitespace-sensitive HTML elements/);
assert.match(syntaxTests, /rejects oversized HTML without attempting a rewrite/);

assert.match(syntaxTests, /doesNotMatch\(html, \/<button/);


assert.match(workspace, /supabase\.functions\.invoke\('ai-studio-assist'/);

assert.match(engine, /opaque-origin iframe sandbox/);
assert.ok(engine.includes("connect-src \'none\'"));
assert.ok(engine.includes("frame-src \'none\'"));
assert.ok(engine.includes("form-action \'none\'"));
assert.doesNotMatch(engine, /https:/);
assert.match(engine, /External scripts disabled in the isolated preview/);
assert.match(engine, /mantiqatix:preview-diagnostic/);
assert.match(engine, /diagnosticsToken/);

assert.match(engine, /approveLocalChangeProposal/);
assert.match(engine, /buildUnifiedPatch/);
assert.match(engine, /diff_too_large/);
assert.match(engine, /proposal\.path !== currentFilePath/);
assert.match(engine, /currentDraft !== proposal\.before/);
assert.match(engine, /stale_draft/);

assert.match(edgeFunction, /service\.auth\.getUser\(token\)/);
assert.match(edgeFunction, /authenticated\.rpc\(\s*"mnty_platform_admin_list_custom_roles"/);
assert.match(edgeFunction, /isTrustedPlatformAdminRegistryResult\(registryResult, null\)/);
assert.doesNotMatch(edgeFunction, /some\(isPlatformRootMembership\)/);
assert.match(edgeFunction, /GEMINI_API_KEY/);
assert.match(edgeFunction, /gemini-3\.8-flash/);
assert.match(edgeFunction, /generativelanguage\.googleapis\.com\/v1beta\/interactions/);
assert.match(edgeFunction, /store: false/);
assert.match(edgeFunction, /system_instruction:/);
assert.match(edgeFunction, /parseAiStudioChangeProposal/);
assert.match(edgeFunction, /extractAiStudioOutputText\(result\)/);
assert.match(edgeFunction, /requiresUserApproval: true/);
assert.match(edgeFunction, /writable: false/);
assert.match(edgeFunction, /requiresUserApproval: true/);
assert.doesNotMatch(edgeFunction, /Access-Control-Allow-Origin['"]?\s*:\s*['"]\*['"]/);
assert.match(edgeFunction, /SUPABASE_SERVICE_ROLE_KEY/);

assert.match(envExample, /VITE_AI_STUDIO_ENABLED="false"/);
assert.match(envExample, /GEMINI_MODEL="gemini-3\.8-flash"/);
assert.match(envExample, /AI_STUDIO_ALLOWED_ORIGINS/);

console.log('PASS: AI Studio workspace is mounted only in the admin AI tab.');
console.log('PASS: HTML preview runs only in an opaque-origin iframe with restrictive CSP and no external scripts/network.');
console.log('PASS: local code drafts persist per public source file in browser storage with a strict size bound.');
console.log('PASS: AI proposal review rejects stale drafts and requires explicit local user approval without GitHub writes.');
console.log('PASS: AI proposals are restricted to the supplied file and require explicit local user approval.');
console.log('PASS: GitHub browsing is public read-only and bounded by an allowlist and size limits.');
console.log('PASS: browser code contains no Gemini or Supabase service-role secret values.');
console.log('PASS: Gemini remains disabled unless explicitly enabled by build config.');
console.log('PASS: Edge Function requires confirmed authenticated private-registry platform-root authorization and keeps provider credentials server-side.');
console.log('PASS: Gemini calls are stateless and proposal output is validated before being returned.');
