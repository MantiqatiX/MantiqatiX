import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { SyntaxHighlightedEditor } from './SyntaxHighlightedEditor';
import { formatSourceCode, inferSourceLanguage } from '../../lib/aiStudioSyntax';
import {
  addLocalStudioProject,
  buildLocalStudioProjectTree,
  filterLocalStudioProjectTree,
  createLocalStudioFile,
  deleteLocalStudioFile,
  isSafeLocalStudioPath,
  deleteLocalStudioProject,
  duplicateLocalStudioProject,
  exportLocalStudioProject,
  importLocalStudioProject,
  LOCAL_STUDIO_PROJECTS_KEY,
  readLocalStudioProjects,
  renameLocalStudioProject,
  renameOrMoveLocalStudioFile,
  saveLocalStudioFile,
} from '../../lib/aiStudioLocalProjects';
import { approveLocalChangeProposal, buildSandboxPreviewDocument, buildUnifiedPatch, canRunHtmlPreview as isPreviewableHtml } from '../../lib/aiStudioWorkspaceEngine';
import {
  ArrowUp,
  CircleDot,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  Files,
  Folder,
  FolderOpen,
  GitBranch,
  GripVertical,
  History,
  LockKeyhole,
  Maximize2,
  MessageSquare,
  Minimize2,
  Monitor,
  PanelLeftClose,
  PanelRightClose,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';

type RepositoryFile = {
  path: string;
  size: number;
};

type RepositoryTreeNode = {
  name: string;
  path: string;
  type: 'folder' | 'file';
  file?: RepositoryFile;
  children: RepositoryTreeNode[];
};

type RepositoryTreeStatus = 'loading' | 'ready' | 'partial' | 'error';
type FileReadStatus = 'idle' | 'loading' | 'loaded' | 'error';

const repositoryTreeUrl = 'https://api.github.com/repos/MantiqatiX/mantiqatiX/git/trees/main?recursive=1';
const rawRepositoryBaseUrl = 'https://raw.githubusercontent.com/MantiqatiX/mantiqatiX/main/';

const localDraftStoragePrefix = 'mantiqatix:ai-studio:draft:v1:';
const localDraftStorageKey = (path: string) => localDraftStoragePrefix + path;

const readLocalDraft = (path: string): string | null => {
  try {
    const value = window.localStorage.getItem(localDraftStorageKey(path));
    return value !== null && value.length <= 180_000 ? value : null;
  } catch {
    return null;
  }
};

const writeLocalDraft = (path: string, content: string, original: string): boolean => {
  if (content.length > 180_000) return false;
  try {
    const key = localDraftStorageKey(path);
    if (content === original) {
      window.localStorage.removeItem(key);
      return true;
    }
    let otherDraftChars = 0;
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const storedKey = window.localStorage.key(index);
      if (!storedKey || storedKey === key || !storedKey.startsWith(localDraftStoragePrefix)) continue;
      otherDraftChars += window.localStorage.getItem(storedKey)?.length ?? 0;
    }
    if (otherDraftChars + content.length > 400_000) return false;
    window.localStorage.setItem(key, content);
    return true;
  } catch {
    return false;
  }
};

const buildRepositoryTree = (files: RepositoryFile[]): RepositoryTreeNode[] => {
  const root: RepositoryTreeNode = { name: '', path: '', type: 'folder', children: [] };
  for (const file of files) {
    const segments = file.path.split('/').filter(Boolean);
    let parent = root;
    let currentPath = '';
    segments.forEach((segment, index) => {
      currentPath = currentPath ? currentPath + '/' + segment : segment;
      const isFile = index === segments.length - 1;
      let node = parent.children.find((item) => item.name === segment);
      if (!node) {
        node = { name: segment, path: currentPath, type: isFile ? 'file' : 'folder', ...(isFile ? { file } : {}), children: [] };
        parent.children.push(node);
      }
      parent = node;
    });
  }
  const sortNodes = (nodes: RepositoryTreeNode[]) => {
    nodes.sort((a, b) => a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : a.name.localeCompare(b.name));
    nodes.forEach((node) => sortNodes(node.children));
  };
  sortNodes(root.children);
  return root.children;
};
const isBrowsableRepositoryPath = (path: string, size: number) => {
  const allowedRoots = ['src/', 'supabase/functions/', 'scripts/', 'docs/'];
  const allowedRoot = allowedRoots.some((root) => path.startsWith(root));
  const allowedRootFile = ['server.ts', 'vite.config.ts', 'package.json', 'index.html', 'TODO.md', 'PROJECT_CONTINUITY.md'].includes(path);
  const allowedExtension = /\.(tsx?|jsx?|mjs|json|css|html|md|ya?ml|sql)$/i.test(path);
  const blockedPath = /(^|\/)(?:node_modules|dist|\.data|secrets?)(\/|$)|(^|\/)\.env[^/]*$/i.test(path);
  return (allowedRoot || allowedRootFile) && allowedExtension && !blockedPath && size <= 180_000;
};

type WorkspaceSurface = 'preview' | 'code' | 'split' | 'changes';
type PreviewSize = 'desktop' | 'tablet' | 'mobile';
type MobilePane = 'files' | 'workspace' | 'assistant';
type AssistantMessage = { role: 'user' | 'model'; text: string };
type AssistantConversation = { id: string; title: string; updatedAt: number; messages: AssistantMessage[] };
type PreviewDiagnostic = { id: string; kind: 'error' | 'rejection'; message: string; line: number | null; column: number | null };

const LOCAL_PROJECT_FILE_PREFIX = 'local-project://';
const localProjectFileRef = (projectId: string, path: string) => LOCAL_PROJECT_FILE_PREFIX + projectId + '/' + path;
const parseLocalProjectFileRef = (value: string): { projectId: string; path: string } | null => {
  if (!value.startsWith(LOCAL_PROJECT_FILE_PREFIX)) return null;
  const rest = value.slice(LOCAL_PROJECT_FILE_PREFIX.length);
  const separator = rest.indexOf('/');
  if (separator <= 0 || separator === rest.length - 1) return null;
  return { projectId: rest.slice(0, separator), path: rest.slice(separator + 1) };
};

const localAssistantConversationsKey = 'mantiqatix:ai-studio:conversations:v1';
const localFilesPanelWidthKey = 'mantiqatix:ai-studio:files-width:v1';
const localAssistantPanelWidthKey = 'mantiqatix:ai-studio:assistant-width:v1';

const readLocalPanelWidth = (key: string, fallback: number, minimum: number, maximum: number): number => {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = Number(window.localStorage.getItem(key));
    return Number.isFinite(value) && value > 0
      ? Math.round(Math.min(maximum, Math.max(minimum, value)))
      : fallback;
  } catch {
    return fallback;
  }
};

const createLocalConversationId = () => {
  try { return crypto.randomUUID(); } catch { return 'local-chat-' + Date.now().toString(36); }
};

const boundLocalAssistantConversations = (conversations: AssistantConversation[]): AssistantConversation[] => {
  let remaining = 100_000;
  const result: AssistantConversation[] = [];
  for (const conversation of conversations.slice(0, 20)) {
    const messages: AssistantMessage[] = [];
    for (const message of conversation.messages.slice(-30).reverse()) {
      if (remaining <= 0) break;
      const text = message.text.slice(-Math.min(6000, remaining));
      remaining -= text.length;
      messages.unshift({ role: message.role, text });
    }
    result.push({ ...conversation, title: conversation.title.slice(0, 80), messages });
    if (remaining <= 0) break;
  }
  return result;
};
const readLocalAssistantConversations = (): AssistantConversation[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(localAssistantConversationsKey);
    if (!raw || raw.length > 220_000) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AssistantConversation => {
      if (!item || typeof item !== 'object') return false;
      const chat = item as Partial<AssistantConversation>;
      return typeof chat.id === 'string' && typeof chat.title === 'string' &&
        typeof chat.updatedAt === 'number' && Array.isArray(chat.messages);
    }).slice(0, 20).map((chat) => ({
      id: chat.id,
      title: chat.title.slice(0, 80),
      updatedAt: chat.updatedAt,
      messages: chat.messages.filter((message): message is AssistantMessage =>
        !!message && typeof message === 'object' &&
        ((message as AssistantMessage).role === 'user' || (message as AssistantMessage).role === 'model') &&
        typeof (message as AssistantMessage).text === 'string'
      ).slice(-80).map((message) => ({ role: message.role, text: message.text.slice(0, 8000) })),
    }));
  } catch {
    return [];
  }
};
type AssistantMode = 'chat' | 'propose_changes';
type PendingChangeProposal = { summary: string; path: string; before: string; content: string };

const surfaceLabels: Record<WorkspaceSurface, string> = {
  preview: 'المعاينة',
  code: 'الكود',
  split: 'تقسيم',
  changes: 'التغييرات',
};

const countChangedLines = (original: string, draft: string) => {
  const originalLines = original.split('\n');
  const draftLines = draft.split('\n');
  const lineCount = Math.max(originalLines.length, draftLines.length);
  let changed = 0;
  for (let index = 0; index < lineCount; index += 1) {
    if (originalLines[index] !== draftLines[index]) changed += 1;
  }
  return changed;
};

const previewWidths: Record<PreviewSize, string> = {
  desktop: 'max-w-full',
  tablet: 'max-w-[760px]',
  mobile: 'max-w-[390px]',
};

/**
 * The workspace shell is intentionally UI-only until secure project storage,
 * repository access, a sandboxed preview service, and an authenticated Gemini
 * endpoint are available. It must never pretend that edits or AI requests ran.
 */
export const AdminAiStudioWorkspace: React.FC = () => {
  const [surface, setSurface] = useState<WorkspaceSurface>('preview');
  const [previewSize, setPreviewSize] = useState<PreviewSize>('desktop');
  const [mobilePane, setMobilePane] = useState<MobilePane>('workspace');
  const [filesPanelWidth, setFilesPanelWidth] = useState(() => readLocalPanelWidth(localFilesPanelWidthKey, 244, 196, 420));
  const [assistantPanelWidth, setAssistantPanelWidth] = useState(() => readLocalPanelWidth(localAssistantPanelWidthKey, 340, 276, 480));
  const [resizingPanel, setResizingPanel] = useState<'files' | 'assistant' | null>(null);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [filesPanelOpen, setFilesPanelOpen] = useState(true);
  const [assistantPanelOpen, setAssistantPanelOpen] = useState(true);
  const [repositoryFiles, setRepositoryFiles] = useState<RepositoryFile[]>([]);
  const [repositoryStatus, setRepositoryStatus] = useState<RepositoryTreeStatus>('loading');
  const [repositoryWasTruncated, setRepositoryWasTruncated] = useState(false);
  const [repositorySearch, setRepositorySearch] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<string[]>(['src', 'supabase', 'scripts', 'docs']);
  const [openFiles, setOpenFiles] = useState<string[]>([]);
  const [treeReload, setTreeReload] = useState(0);
  const [selectedFile, setSelectedFile] = useState('');
  const projectImportInputRef = useRef<HTMLInputElement | null>(null);
  const [localProjects, setLocalProjects] = useState(() => readLocalStudioProjects());
  const [activeLocalProjectId, setActiveLocalProjectId] = useState(() => readLocalStudioProjects()[0]?.id ?? '');
  const [expandedLocalFolders, setExpandedLocalFolders] = useState<string[]>(['src']);
  const [localProjectSearch, setLocalProjectSearch] = useState('');
  const activeLocalProject = localProjects.find((project) => project.id === activeLocalProjectId) ?? null;
  const localProjectTree = buildLocalStudioProjectTree(activeLocalProject?.files ?? {});
  const filteredLocalProjectTree = filterLocalStudioProjectTree(localProjectTree, localProjectSearch);
  const selectedLocalProjectFile = parseLocalProjectFileRef(selectedFile);
  const [fileContent, setFileContent] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [fileReadStatus, setFileReadStatus] = useState<FileReadStatus>('idle');
  const [editorScrollTop, setEditorScrollTop] = useState(0);
  const [previewDocument, setPreviewDocument] = useState('');
  const [previewSourcePath, setPreviewSourcePath] = useState('');
  const [previewContentSnapshot, setPreviewContentSnapshot] = useState('');
  const [previewRevision, setPreviewRevision] = useState(0);
  const [previewToken, setPreviewToken] = useState('');
  const [previewDiagnostics, setPreviewDiagnostics] = useState<PreviewDiagnostic[]>([]);
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  const previewTokenRef = useRef('');
  const [patchExportError, setPatchExportError] = useState('');
  const [formattingError, setFormattingError] = useState('');
  const [editorSaveNotice, setEditorSaveNotice] = useState('');
  const editorShortcutsRef = useRef<{ save: () => void; format: () => void }>({ save: () => {}, format: () => {} });
  const canRunHtmlPreviewNow = fileReadStatus === 'loaded' && isPreviewableHtml(selectedFile, draftContent);

  const startPanelResize = (panel: 'files' | 'assistant', event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setResizingPanel(panel);
  };

  const updatePanelResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingPanel) return;
    const bounds = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!bounds) return;
    if (resizingPanel === 'files') {
      setFilesPanelWidth(Math.round(Math.min(420, Math.max(196, event.clientX - bounds.left))));
    } else {
      setAssistantPanelWidth(Math.round(Math.min(480, Math.max(276, bounds.right - event.clientX))));
    }
  };

  const finishPanelResize = (event: React.PointerEvent<HTMLDivElement>) => {
    setResizingPanel(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const adjustPanelWidthByKeyboard = (panel: 'files' | 'assistant', event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const movement = event.key === 'ArrowRight' ? 16 : -16;
    if (panel === 'files') {
      setFilesPanelWidth((width) => Math.min(420, Math.max(196, width + movement)));
    } else {
      setAssistantPanelWidth((width) => Math.min(480, Math.max(276, width - movement)));
    }
  };

  const editorLineCount = Math.max(1, draftContent.split('\n').length);

  useEffect(() => setEditorScrollTop(0), [selectedFile]);

  const runHtmlPreview = () => {
    if (!canRunHtmlPreviewNow) return;
    const token = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    previewTokenRef.current = token;
    setPreviewToken(token);
    setPreviewDiagnostics([]);
    setPreviewDocument(buildSandboxPreviewDocument(draftContent, token));
    setPreviewSourcePath(selectedFile);
    setPreviewContentSnapshot(draftContent);
    setPreviewRevision((revision) => revision + 1);
  };

  useEffect(() => {
    const handlePreviewDiagnostic = (event: MessageEvent) => {
      const expectedToken = previewTokenRef.current;
      if (!expectedToken || event.source !== previewFrameRef.current?.contentWindow) return;
      if (!event.data || typeof event.data !== 'object') return;
      const data = event.data as Record<string, unknown>;
      if (data.channel !== 'mantiqatix:preview-diagnostic' || data.token !== expectedToken) return;
      if (data.kind !== 'error' && data.kind !== 'rejection') return;
      const message = typeof data.message === 'string' ? data.message.slice(0, 500) : 'خطأ غير معروف في المعاينة';
      const line = typeof data.line === 'number' && Number.isInteger(data.line) && data.line > 0 ? data.line : null;
      const column = typeof data.column === 'number' && Number.isInteger(data.column) && data.column > 0 ? data.column : null;
      setPreviewDiagnostics((current) => [
        ...current.slice(-19),
        { id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), kind: data.kind as 'error' | 'rejection', message, line, column },
      ]);
    };
    window.addEventListener('message', handlePreviewDiagnostic);
    return () => window.removeEventListener('message', handlePreviewDiagnostic);
  }, []);

  const renderPreviewDiagnostics = () => {
    if (!previewToken || previewSourcePath !== selectedFile) return null;
    return (
      <div role="status" aria-live="polite" className="shrink-0 border-t border-slate-200 bg-slate-50 px-3 py-2" dir="rtl">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] font-black text-slate-700">تشخيصات المعاينة</span>
          <span className="text-[9px] text-slate-500">{previewDiagnostics.length} خطأ مرصود</span>
        </div>
        {previewDiagnostics.length === 0 ? (
          <p className="mt-1 text-[9px] text-slate-500">مراقبة أخطاء JavaScript والوعود غير المعالجة مفعّلة.</p>
        ) : (
          <div className="mt-1 max-h-24 space-y-1 overflow-auto">
            {previewDiagnostics.slice(-5).map((diagnostic) => (
              <div key={diagnostic.id} className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[9px] text-rose-800">
                <span className="font-bold">{diagnostic.kind === 'error' ? 'خطأ JavaScript' : 'Promise غير معالجة'}</span>
                {diagnostic.line && <span className="mx-1 text-rose-500">سطر {diagnostic.line}{diagnostic.column ? ':' + diagnostic.column : ''}</span>}
                <p className="mt-0.5 break-words" dir="ltr">{diagnostic.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (!previewFullscreen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewFullscreen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewFullscreen]);

  const downloadWorkspaceText = (filename: string, content: string, mimeType: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPatch = () => {
    const result = buildUnifiedPatch(selectedFile, fileContent, draftContent);
    if (!result.ok) {
      setPatchExportError('الملف كبير جداً لإنشاء Patch آمن داخل المتصفح. نزّل الملف المعدل بدلاً من ذلك.');
      return;
    }
    if (!result.patch) {
      setPatchExportError('لا توجد تغييرات لتصديرها.');
      return;
    }
    setPatchExportError('');
    downloadWorkspaceText(
      selectedFile.replace(/[^a-z0-9._-]+/gi, '_') + '.patch',
      result.patch,
      'text/x-diff;charset=utf-8',
    );
  };

  const handleDownloadDraft = () => {
    if (!selectedFile || fileReadStatus !== 'loaded') return;
    setPatchExportError('');
    downloadWorkspaceText(
      selectedFile.split('/').pop() || 'draft.txt',
      draftContent,
      'text/plain;charset=utf-8',
    );
  };
  const [localConversations, setLocalConversations] = useState<AssistantConversation[]>(readLocalAssistantConversations);
  const [activeConversationId, setActiveConversationId] = useState<string>(() => readLocalAssistantConversations()[0]?.id ?? createLocalConversationId());
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>(() => readLocalAssistantConversations()[0]?.messages ?? []);
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('chat');
  const [pendingProposal, setPendingProposal] = useState<PendingChangeProposal | null>(null);
  const [assistantDraft, setAssistantDraft] = useState('');
  const [assistantSending, setAssistantSending] = useState(false);
  const [assistantError, setAssistantError] = useState('');
  const [conversationSearch, setConversationSearch] = useState('');
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [editingConversationTitle, setEditingConversationTitle] = useState('');
  const [pendingDeleteConversationId, setPendingDeleteConversationId] = useState<string | null>(null);
  const assistantEnabled = import.meta.env.VITE_AI_STUDIO_ENABLED === 'true' && Boolean(supabase);

  useEffect(() => {
    try { window.localStorage.setItem(LOCAL_STUDIO_PROJECTS_KEY, JSON.stringify(localProjects)); } catch { /* local project storage is bounded and best-effort */ }
  }, [localProjects]);

  useEffect(() => {
    if (!activeLocalProjectId && localProjects[0]) setActiveLocalProjectId(localProjects[0].id);
  }, [activeLocalProjectId, localProjects]);

  useEffect(() => {
    try { window.localStorage.setItem(localFilesPanelWidthKey, String(filesPanelWidth)); } catch { /* optional browser preference */ }
  }, [filesPanelWidth]);

  useEffect(() => {
    try { window.localStorage.setItem(localAssistantPanelWidthKey, String(assistantPanelWidth)); } catch { /* optional browser preference */ }
  }, [assistantPanelWidth]);

  const visibleConversations = localConversations.filter((conversation) =>
    conversation.title.toLocaleLowerCase().includes(conversationSearch.trim().toLocaleLowerCase())
  );

  useEffect(() => {
    setLocalConversations((conversations) => {
      const existing = conversations.find((conversation) => conversation.id === activeConversationId);
      const firstUserMessage = assistantMessages.find((message) => message.role === 'user')?.text.trim();
      const title = existing?.title && existing.title !== 'محادثة جديدة'
        ? existing.title
        : firstUserMessage ? firstUserMessage.slice(0, 54) : 'محادثة جديدة';
      const updated: AssistantConversation = {
        id: activeConversationId,
        title,
        updatedAt: Date.now(),
        messages: assistantMessages.slice(-30).map((message) => ({ role: message.role, text: message.text.slice(0, 6000) })),
      };
      return [updated, ...conversations.filter((conversation) => conversation.id !== activeConversationId)].slice(0, 20);
    });
  }, [assistantMessages, activeConversationId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(localAssistantConversationsKey, JSON.stringify(boundLocalAssistantConversations(localConversations)));
    } catch {
      // Conversation history is a best-effort browser-local feature; a full quota never blocks editing.
    }
  }, [localConversations]);

  const startNewConversation = () => {
    const id = createLocalConversationId();
    setActiveConversationId(id);
    setAssistantMessages([]);
    setAssistantDraft('');
    setAssistantError('');
    setPendingProposal(null);
    setAssistantMode('chat');
  };

  const selectConversation = (conversation: AssistantConversation) => {
    setActiveConversationId(conversation.id);
    setAssistantMessages(conversation.messages);
    setAssistantError('');
    setPendingProposal(null);
    setAssistantMode('chat');
  };

  const beginConversationRename = (conversation: AssistantConversation) => {
    setEditingConversationId(conversation.id);
    setEditingConversationTitle(conversation.title);
    setPendingDeleteConversationId(null);
  };

  const saveConversationRename = (conversationId: string) => {
    const title = editingConversationTitle.trim().slice(0, 80);
    if (!title) return;
    setLocalConversations((conversations) => conversations.map((conversation) =>
      conversation.id === conversationId ? { ...conversation, title } : conversation
    ));
    setEditingConversationId(null);
    setEditingConversationTitle('');
  };

  const deleteConversation = (conversationId: string) => {
    const remaining = localConversations.filter((conversation) => conversation.id !== conversationId);
    setLocalConversations(remaining);
    setPendingDeleteConversationId(null);
    setEditingConversationId(null);
    if (activeConversationId === conversationId) {
      if (remaining[0]) selectConversation(remaining[0]);
      else startNewConversation();
    }
  };


  const handleSendAssistantMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const prompt = assistantDraft.trim();
    if (!prompt || !assistantEnabled || !supabase || assistantSending) return;

    const history = assistantMessages.slice(-8).map((message) => ({
      role: message.role,
      text: message.text,
    }));
    const context = fileReadStatus === 'loaded' && selectedFile
      ? { path: selectedFile, content: assistantMode === 'propose_changes' ? draftContent : draftContent.slice(0, 16000) }
      : undefined;

    setAssistantMessages((messages) => [...messages, { role: 'user', text: prompt }]);
    setAssistantDraft('');
    setAssistantError('');
    setAssistantSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-studio-assist', {
        body: { prompt, mode: assistantMode, history, context },
      });
      if (error) {
        let providerReason = '';
        const response = (error as any).context;
        if (response && typeof response.json === 'function') {
          try {
            const payload = await response.json();
            providerReason = String(payload?.error || '');
          } catch {
            providerReason = '';
          }
        }
        const messages: Record<string, string> = {
          gemini_not_configured: 'مفتاح Gemini غير مضبوط في أسرار Supabase.',
          platform_admin_required: 'هذه الأداة متاحة لحساب Super Admin بصلاحية المنصة فقط.',
          confirmed_auth_required: 'سجّل الدخول بحساب موثّق ثم أعد المحاولة.',
          authorization_check_unavailable: 'تعذر التحقق من صلاحية Super Admin حالياً.',
          origin_not_allowed: 'عنوان التطبيق غير مضاف إلى AI_STUDIO_ALLOWED_ORIGINS.',
          gemini_rate_limited: 'تم الوصول إلى حد طلبات Gemini. حاول لاحقاً.',
          gemini_provider_error: 'تعذر على Gemini معالجة الطلب. راجع إعدادات مزود الخدمة.',
          change_context_required: 'اختر ملفاً واقرأه أولاً قبل طلب اقتراح تعديل.',
        };
        throw new Error(messages[providerReason] || 'تعذر الاتصال بخدمة مساعد التطوير. تحقق من نشر Edge Function وإعداداتها.');
      }
      if (!data?.success) throw new Error('لم تصل إجابة صالحة من Gemini.');

      if (assistantMode === 'propose_changes') {
        const change = data?.proposal?.changes?.[0];
        if (
          data.kind !== 'change_proposal' ||
          typeof data?.proposal?.summary !== 'string' ||
          change?.path !== selectedFile ||
          typeof change?.content !== 'string' ||
          !change.content.trim()
        ) {
          throw new Error('مقترح التعديل غير صالح أو لا يطابق الملف المفتوح.');
        }
        setPendingProposal({
          summary: data.proposal.summary,
          path: change.path,
          before: draftContent,
          content: change.content,
        });
        setAssistantMessages((messages) => [
          ...messages,
          { role: 'model', text: 'تم إعداد مقترح تعديل للملف ' + change.path + '. راجعه في تبويب التغييرات قبل تطبيقه على المسودة.' },
        ]);
        setSurface('changes');
      } else {
        if (data.kind !== 'chat' || typeof data.text !== 'string' || !data.text.trim()) {
          throw new Error('لم تصل إجابة صالحة من Gemini.');
        }
        setAssistantMessages((messages) => [...messages, { role: 'model', text: data.text }]);
      }
    } catch (error) {
      setAssistantError(error instanceof Error ? error.message : 'حدث خطأ غير متوقع أثناء إرسال الطلب.');
    } finally {
      setAssistantSending(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    const loadRepositoryTree = async () => {
      setRepositoryStatus('loading');
      try {
        const response = await fetch(repositoryTreeUrl, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(response.status === 403 ? 'GITHUB_RATE_LIMIT' : 'GITHUB_TREE_UNAVAILABLE');
        }
        const payload = (await response.json()) as {
          truncated?: boolean;
          tree?: Array<{ path?: string; type?: string; size?: number }>;
        };
        const files = (payload.tree || [])
          .filter((entry) => entry.type === 'blob' && typeof entry.path === 'string')
          .map((entry) => ({ path: entry.path as string, size: Number(entry.size || 0) }))
          .filter((entry) => isBrowsableRepositoryPath(entry.path, entry.size))
          .sort((a, b) => a.path.localeCompare(b.path));

        if (!controller.signal.aborted) {
          setRepositoryFiles(files);
          setRepositoryWasTruncated(Boolean(payload.truncated));
          setRepositoryStatus(payload.truncated ? 'partial' : 'ready');
        }
      } catch {
        if (!controller.signal.aborted) {
          setRepositoryFiles([]);
          setRepositoryStatus('error');
        }
      }
    };

    void loadRepositoryTree();
    return () => controller.abort();
  }, [treeReload]);

  useEffect(() => {
    if (!selectedFile) {
      setFileContent('');
      setDraftContent('');
      setFileReadStatus('idle');
      return;
    }

    const localReference = parseLocalProjectFileRef(selectedFile);
    if (localReference) {
      const project = localProjects.find((item) => item.id === localReference.projectId);
      const localContent = project?.files[localReference.path];
      if (typeof localContent === 'string') {
        setFileContent(localContent);
        setDraftContent(readLocalDraft(selectedFile) ?? localContent);
        setFileReadStatus('loaded');
      } else {
        setFileReadStatus('error');
      }
      return;
    }

    const controller = new AbortController();
    const encodedPath = selectedFile.split('/').map((segment) => encodeURIComponent(segment)).join('/');
    const loadFile = async () => {
      setFileReadStatus('loading');
      setFileContent('');
      try {
        const response = await fetch(rawRepositoryBaseUrl + encodedPath, { signal: controller.signal });
        if (!response.ok) throw new Error('GITHUB_FILE_UNAVAILABLE');
        const content = await response.text();
        if (content.length > 220_000) throw new Error('GITHUB_FILE_TOO_LARGE');
        if (!controller.signal.aborted) {
          setFileContent(content);
          setDraftContent(readLocalDraft(selectedFile) ?? content);
          setFileReadStatus('loaded');
        }
      } catch {
        if (!controller.signal.aborted) setFileReadStatus('error');
      }
    };

    void loadFile();
    return () => controller.abort();
  }, [selectedFile, localProjects]);

  const visibleRepositoryFiles = repositoryFiles
    .filter((file) => file.path.toLocaleLowerCase().includes(repositorySearch.trim().toLocaleLowerCase()))
    .slice(0, 100);
  const repositoryTree = buildRepositoryTree(visibleRepositoryFiles);

  const createLocalProject = () => {
    const name = window.prompt('اسم المشروع الجديد');
    if (name === null) return;
    const result = addLocalStudioProject(localProjects, name);
    if (!result.ok) {
      window.alert(result.reason === 'size_limit' ? 'وصلت إلى الحد المحلي للمشاريع أو مساحة التخزين.' : 'اكتب اسماً صالحاً للمشروع.');
      return;
    }
    if (!result.project) {
      window.alert('تعذر إنشاء المشروع المحلي.');
      return;
    }
    setLocalProjects(result.projects);
    setActiveLocalProjectId(result.project.id);
    setSelectedFile('');
    setOpenFiles([]);
    setFileContent('');
    setDraftContent('');
    setFileReadStatus('idle');
  };

  const renameActiveLocalProject = () => {
    if (!activeLocalProject) return;
    const name = window.prompt('الاسم الجديد للمشروع', activeLocalProject.name);
    if (name === null) return;
    const result = renameLocalStudioProject(localProjects, activeLocalProject.id, name);
    if (!result.ok) {
      window.alert('تعذر تغيير اسم المشروع. تحقق من الاسم والمساحة المتاحة.');
      return;
    }
    setLocalProjects(result.projects);
  };
  const collectActiveProjectDrafts = () => {
    if (!activeLocalProject) return null;
    const files: Record<string, string> = { ...activeLocalProject.files };
    for (const path of Object.keys(files)) {
      const pending = readLocalDraft(localProjectFileRef(activeLocalProject.id, path));
      if (pending !== null) files[path] = pending;
    }
    return files;
  };

  const resetActiveProjectWorkspace = (projectId: string) => {
    setActiveLocalProjectId(projectId);
    setSelectedFile('');
    setOpenFiles((files) => files.filter((item) => !item.startsWith(LOCAL_PROJECT_FILE_PREFIX)));
    setFileContent('');
    setDraftContent('');
    setFileReadStatus('idle');
    setSurface('preview');
  };

  const duplicateActiveLocalProject = () => {
    if (!activeLocalProject) return;
    const filesWithDrafts = collectActiveProjectDrafts();
    if (!filesWithDrafts) return;
    const result = duplicateLocalStudioProject(localProjects, activeLocalProject.id, filesWithDrafts);
    if (!result.ok) {
      window.alert(result.reason === 'size_limit' ? 'وصلت إلى الحد الأقصى للمشاريع أو مساحة التخزين.' : 'تعذر نسخ المشروع بسبب بيانات ملف غير صالحة.');
      return;
    }
    if (!result.project) {
      window.alert('تعذر إنشاء نسخة من المشروع المحلي.');
      return;
    }
    setLocalProjects(result.projects);
    resetActiveProjectWorkspace(result.project.id);
  };

  const exportActiveLocalProject = () => {
    if (!activeLocalProject) return;
    const filesWithDrafts = collectActiveProjectDrafts();
    if (!filesWithDrafts) return;
    const archive = exportLocalStudioProject(activeLocalProject, filesWithDrafts);
    if (!archive) {
      window.alert('تعذر تصدير المشروع. راجع عدد الملفات وحجمها.');
      return;
    }
    const filename = activeLocalProject.name.replace(/[\\/:*?"<>|]+/g, '_') + '.mantiqatix-project.json';
    downloadWorkspaceText(filename, archive, 'application/json;charset=utf-8');
  };

  const importLocalProjectFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 700_000) {
      window.alert('ملف الاستيراد أكبر من الحد المسموح (700 كيلوبايت).');
      return;
    }
    try {
      const content = await file.text();
      const result = importLocalStudioProject(localProjects, content);
      if (!result.ok) {
        window.alert(result.reason === 'size_limit' ? 'لا توجد مساحة كافية لاستيراد المشروع.' : 'ملف المشروع غير صالح أو يحتوي مسارات وملفات غير آمنة.');
        return;
      }
      if (!result.project) {
        window.alert('تعذر إنشاء المشروع المستورد.');
        return;
      }
      setLocalProjects(result.projects);
      resetActiveProjectWorkspace(result.project.id);
      setFormattingError('تم استيراد نسخة محلية من المشروع. لم يتم رفعها إلى GitHub.');
    } catch {
      window.alert('تعذر قراءة ملف المشروع.');
    }
  };

  const deleteActiveLocalProject = () => {
    if (!activeLocalProject || !window.confirm('حذف المشروع المحلي وملفاته؟ لا يؤثر ذلك على GitHub.')) return;
    for (const path of Object.keys(activeLocalProject.files)) {
      try { window.localStorage.removeItem(localDraftStorageKey(localProjectFileRef(activeLocalProject.id, path))); } catch { /* best-effort local cleanup */ }
    }
    const result = deleteLocalStudioProject(localProjects, activeLocalProject.id);
    if (!result.ok) return;
    setLocalProjects(result.projects);
    resetActiveProjectWorkspace(result.projects[0]?.id ?? '');
  };

  const openLocalProjectFile = (path: string) => {
    if (!activeLocalProject) return;
    const content = activeLocalProject.files[path];
    if (typeof content !== 'string') return;
    const reference = localProjectFileRef(activeLocalProject.id, path);
    setSelectedFile(reference);
    setOpenFiles((files) => files.includes(reference) ? files : [...files, reference]);
    setFileContent(content);
    setDraftContent(readLocalDraft(reference) ?? content);
    setFileReadStatus('loaded');
    setSurface('code');
    setMobilePane('workspace');
  };

  const createLocalProjectFile = () => {
    if (!activeLocalProject) return;
    const path = window.prompt('مسار الملف الجديد مثال: src/components/Card.tsx', 'src/App.tsx');
    if (path === null) return;
    const result = createLocalStudioFile(localProjects, activeLocalProject.id, path, '');
    if (!result.ok) {
      let message = 'المسار غير صالح أو تجاوز حدود التخزين.';
      if (result.reason === 'duplicate') {
        message = 'هذا الملف موجود بالفعل.';
      } else if (result.reason === 'file_limit') {
        message = 'وصل المشروع إلى الحد الأقصى لعدد الملفات.';
      }
      window.alert(message);
      return;
    }
    setLocalProjects(result.projects);
    const cleanPath = path.trim();
    const reference = localProjectFileRef(activeLocalProject.id, cleanPath);
    setSelectedFile(reference);
    setOpenFiles((files) => files.includes(reference) ? files : [...files, reference]);
    setFileContent(result.project?.files[cleanPath] ?? '');
    setDraftContent(result.project?.files[cleanPath] ?? '');
    setFileReadStatus('loaded');
    setSurface('code');
    setMobilePane('workspace');
  };

  const createLocalProjectFolder = () => {
    if (!activeLocalProject) return;
    const input = window.prompt('مسار المجلد الجديد مثال: src/components', 'src/components');
    if (input === null) return;
    const folderPath = input.trim().replace(/\\/+$/, '');
    if (!isSafeLocalStudioPath(folderPath)) {
      window.alert('مسار المجلد غير صالح.');
      return;
    }
    const markerPath = folderPath + '/.keep';
    const result = createLocalStudioFile(localProjects, activeLocalProject.id, markerPath, '');
    if (!result.ok) {
      window.alert(result.reason === 'duplicate' ? 'هذا المجلد موجود بالفعل.' : 'تعذر إنشاء المجلد بسبب حدود التخزين أو المسار.');
      return;
    }
    setLocalProjects(result.projects);
    const ancestorFolders = folderPath.split('/').map((_segment, index, segments) => segments.slice(0, index + 1).join('/'));
    setExpandedLocalFolders((folders) => Array.from(new Set([...folders, ...ancestorFolders])));
  };

  const renameOrMoveProjectFile = (path: string) => {
    if (!activeLocalProject) return;
    const nextPath = window.prompt('اكتب المسار الجديد لإعادة التسمية أو النقل', path);
    if (nextPath === null || nextPath.trim() === path) return;
    const result = renameOrMoveLocalStudioFile(localProjects, activeLocalProject.id, path, nextPath);
    if (!result.ok) {
      window.alert(result.reason === 'duplicate' ? 'يوجد ملف آخر بهذا المسار.' : 'المسار الجديد غير صالح.');
      return;
    }
    const oldReference = localProjectFileRef(activeLocalProject.id, path);
    const newReference = localProjectFileRef(activeLocalProject.id, nextPath.trim());
    const originalContent = activeLocalProject.files[path] ?? '';
    const pendingDraft = readLocalDraft(oldReference);
    if (pendingDraft !== null) {
      writeLocalDraft(oldReference, originalContent, originalContent);
      if (!writeLocalDraft(newReference, pendingDraft, originalContent)) {
        writeLocalDraft(oldReference, pendingDraft, originalContent);
        setFormattingError('تعذر نقل المسودة المحلية بسبب حد التخزين. احفظ الملف قبل إعادة التسمية أو النقل.');
        return;
      }
    }
    setLocalProjects(result.projects);
    setOpenFiles((files) => files.map((item) => item === oldReference ? newReference : item));
    if (selectedFile === oldReference) setSelectedFile(newReference);
  };

  const deleteLocalProjectFolder = (folderPath: string) => {
    if (!activeLocalProject) return;
    const descendants = Object.keys(activeLocalProject.files).filter((path) => path.startsWith(folderPath + '/'));
    if (!descendants.length || !window.confirm('حذف المجلد ' + folderPath + ' وجميع ملفاته؟')) return;
    let nextProjects = localProjects;
    for (const path of descendants) {
      const result = deleteLocalStudioFile(nextProjects, activeLocalProject.id, path);
      if (!result.ok) {
        window.alert('تعذر حذف كل ملفات المجلد. لم يكتمل الحذف.');
        return;
      }
      nextProjects = result.projects;
      const reference = localProjectFileRef(activeLocalProject.id, path);
      const originalContent = activeLocalProject.files[path] ?? '';
      writeLocalDraft(reference, originalContent, originalContent);
    }
    setLocalProjects(nextProjects);
    setOpenFiles((files) => files.filter((file) => !file.startsWith(localProjectFileRef(activeLocalProject.id, folderPath + '/'))));
    if (selectedLocalProjectFile?.projectId === activeLocalProject.id && selectedLocalProjectFile.path.startsWith(folderPath + '/')) {
      setSelectedFile('');
      setFileContent('');
      setDraftContent('');
      setFileReadStatus('idle');
      setSurface('preview');
    }
    setExpandedLocalFolders((folders) => folders.filter((folder) => folder !== folderPath && !folder.startsWith(folderPath + '/')));
  };

  const removeLocalProjectFile = (path: string) => {
    if (!activeLocalProject || !window.confirm('حذف الملف محلياً من هذا المشروع؟ لا يؤثر ذلك على GitHub.')) return;
    const result = deleteLocalStudioFile(localProjects, activeLocalProject.id, path);
    if (!result.ok) return;
    const reference = localProjectFileRef(activeLocalProject.id, path);
    const originalContent = activeLocalProject.files[path] ?? '';
    writeLocalDraft(reference, originalContent, originalContent);
    setLocalProjects(result.projects);
    setOpenFiles((files) => files.filter((item) => item !== reference));
    if (selectedFile === reference) {
      setSelectedFile('');
      setFileContent('');
      setDraftContent('');
      setFileReadStatus('idle');
      setSurface('preview');
    }
  };

  const selectedEditorPath = selectedLocalProjectFile?.path ?? selectedFile;
  const canFormatSelectedSource = fileReadStatus === 'loaded' &&
    (inferSourceLanguage(selectedEditorPath) === 'json' || /\.html?$/i.test(selectedEditorPath));

  const formatSelectedDraft = () => {
    const result = formatSourceCode(draftContent, selectedEditorPath);
    if (!result.ok) {
      const message = result.reason === 'invalid_json'
        ? 'تعذر التنسيق: محتوى JSON غير صالح.'
        : result.reason === 'invalid_html'
          ? 'تعذر التنسيق: بنية HTML غير متوازنة. لم تتغير المسودة.'
          : result.reason === 'too_large'
            ? 'الملف أكبر من الحد المسموح للتنسيق.'
            : 'هذا الملف يحتوي عناصر حساسة أو نوعاً غير مدعوم للتنسيق الآمن.';
      setFormattingError(message);
      return;
    }
    setDraftContent(result.content);
    if (!writeLocalDraft(selectedFile, result.content, fileContent)) {
      setFormattingError('تعذر حفظ المسودة المنسقة بسبب حد التخزين المحلي.');
      return;
    }
    setFormattingError('');
    setEditorSaveNotice('');
  };

  const saveSelectedLocalProjectFile = () => {
    if (!selectedLocalProjectFile) return;
    const result = saveLocalStudioFile(localProjects, selectedLocalProjectFile.projectId, selectedLocalProjectFile.path, draftContent);
    if (!result.ok) {
      setPatchExportError('تعذر حفظ الملف محلياً. تحقق من حجم الملف ومساحة المتصفح.');
      return;
    }
    setLocalProjects(result.projects);
    setFileContent(draftContent);
    if (!writeLocalDraft(selectedFile, draftContent, draftContent)) {
      setFormattingError('تعذر تنظيف المسودة القديمة من التخزين المحلي؛ الملف نفسه تم حفظه داخل المشروع.');
    } else {
      setFormattingError('');
    }
    setPatchExportError('');
    setEditorSaveNotice('تم حفظ الملف في المشروع المحلي.');
  };

  const saveWorkspaceDraft = () => {
    if (fileReadStatus !== 'loaded' || !selectedFile) return;
    if (selectedLocalProjectFile) {
      saveSelectedLocalProjectFile();
      return;
    }
    if (!writeLocalDraft(selectedFile, draftContent, fileContent)) {
      setFormattingError('تعذر حفظ المسودة محلياً. تحقق من مساحة المتصفح.');
      return;
    }
    setFormattingError('');
    setEditorSaveNotice('تم حفظ المسودة على هذا المتصفح فقط؛ لم يتم تعديل GitHub.');
  };

  const formatWorkspaceDraft = () => {
    if (canFormatSelectedSource) formatSelectedDraft();
  };

  editorShortcutsRef.current = { save: saveWorkspaceDraft, format: formatWorkspaceDraft };

  useEffect(() => {
    const handleEditorShortcut = (event: KeyboardEvent) => {
      const command = event.ctrlKey || event.metaKey;
      if (!command || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 's' && fileReadStatus === 'loaded' && selectedFile) {
        event.preventDefault();
        editorShortcutsRef.current.save();
      } else if (key === 'f' && event.shiftKey && canFormatSelectedSource) {
        event.preventDefault();
        editorShortcutsRef.current.format();
      }
    };
    window.addEventListener('keydown', handleEditorShortcut);
    return () => window.removeEventListener('keydown', handleEditorShortcut);
  }, [fileReadStatus, selectedFile, canFormatSelectedSource]);

  const openRepositoryFile = (path: string) => {
    setSelectedFile(path);
    setOpenFiles((files) => files.includes(path) ? files : [...files, path]);
    setSurface('code');
    setMobilePane('workspace');
  };

  const closeRepositoryFile = (path: string) => {
    const next = openFiles.filter((file) => file !== path);
    setOpenFiles(next);
    if (selectedFile === path) {
      const previousIndex = openFiles.indexOf(path);
      const nextPath = next[Math.max(0, previousIndex - 1)] || next[previousIndex] || '';
      setSelectedFile(nextPath);
      if (!nextPath) setSurface('preview');
    }
  };

  const renderLocalProjectFile = ([path, content]: [string, string]) => {
    const reference = activeLocalProject ? localProjectFileRef(activeLocalProject.id, path) : '';
    const isSelected = selectedFile === reference;
    return (
      <div key={path} className={'group flex items-center gap-1 rounded-lg px-1 ' + (isSelected ? 'bg-indigo-500/15' : 'hover:bg-white/5')}>
        <button type="button" onClick={() => openLocalProjectFile(path)} aria-pressed={isSelected}
          className={'min-w-0 flex-1 truncate py-2 text-left text-[10px] ' + (isSelected ? 'text-indigo-100' : 'text-slate-300')} title={path} dir="ltr">
          <FileCode2 className="mr-2 inline h-3.5 w-3.5 text-emerald-300" />{path}
        </button>
        <button type="button" onClick={() => renameOrMoveProjectFile(path)} aria-label={'إعادة تسمية أو نقل ' + path}
          className="rounded px-1.5 py-1 text-[9px] text-slate-500 hover:bg-white/10 hover:text-white">نقل</button>
        <button type="button" onClick={() => removeLocalProjectFile(path)} aria-label={'حذف ' + path}
          className="rounded px-1.5 py-1 text-[9px] text-rose-300/70 hover:bg-rose-500/15 hover:text-rose-200">حذف</button>
      </div>
    );
  };

  const renderLocalProjectTreeNode = (node: import('../../lib/aiStudioLocalProjects').LocalStudioTreeNode, depth = 0): React.ReactNode => {
    const isFile = Boolean(node.filePath) && node.children.length === 0;
    if (isFile && node.filePath && activeLocalProject) {
      return (
        <div key={node.path} style={{ paddingLeft: depth * 10 }}>
          {renderLocalProjectFile([node.filePath, activeLocalProject.files[node.filePath] ?? ''])}
        </div>
      );
    }
    const expanded = !!localProjectSearch.trim() || expandedLocalFolders.includes(node.path);
    return (
      <div key={node.path} style={{ paddingLeft: depth * 10 }}>
        <div className="group flex items-center gap-1 rounded-lg px-1 hover:bg-white/5">
          <button type="button" onClick={() => setExpandedLocalFolders((folders) =>
            folders.includes(node.path) ? folders.filter((folder) => folder !== node.path) : [...folders, node.path]
          )} aria-expanded={expanded} className="min-w-0 flex-1 truncate py-2 text-left text-[10px] text-amber-200" dir="ltr">
            <span className="mr-1 text-slate-500">{expanded ? '▾' : '▸'}</span>
            <Folder className="mr-2 inline h-3.5 w-3.5" />{node.name}
          </button>
          <button type="button" onClick={() => deleteLocalProjectFolder(node.path)} aria-label={'حذف المجلد ' + node.path}
            className="rounded px-1.5 py-1 text-[9px] text-rose-300/70 hover:bg-rose-500/15 hover:text-rose-200">حذف المجلد</button>
        </div>
        {expanded && node.children.map((child) => renderLocalProjectTreeNode(child, depth + 1))}
      </div>
    );
  };

  const renderRepositoryNode = (node: RepositoryTreeNode, depth = 0): React.ReactNode => {
    if (node.type === 'file' && node.file) {
      return (
        <button key={node.path} type="button" onClick={() => openRepositoryFile(node.path)}
          aria-pressed={selectedFile === node.path}
          className={'flex w-full items-center gap-2 rounded-lg py-2 text-left text-[10px] transition hover:bg-white/5 ' + (selectedFile === node.path ? 'bg-indigo-500/15 text-indigo-100' : 'text-slate-400')}
          style={{ paddingInlineStart: String(depth * 12 + 10) + 'px', paddingInlineEnd: '10px' }} title={node.path}>
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
          <span className="min-w-0 flex-1 truncate" dir="ltr">{node.name}</span>
        </button>
      );
    }
    const expanded = Boolean(repositorySearch.trim()) || expandedFolders.includes(node.path);
    return (
      <div key={node.path}>
        <button type="button" onClick={() => setExpandedFolders((folders) => expanded ? folders.filter((path) => path !== node.path) : [...folders, node.path])}
          aria-expanded={expanded}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[10px] font-bold text-slate-300 transition hover:bg-white/5"
          style={{ paddingInlineStart: String(depth * 12 + 8) + 'px' }}>
          {expanded ? <ChevronDown className="h-3 w-3 shrink-0 text-slate-500" /> : <ChevronRight className="h-3 w-3 shrink-0 text-slate-500" />}
          {expanded ? <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-300" /> : <Folder className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
          <span className="truncate" dir="ltr">{node.name}</span>
        </button>
        {expanded && <div>{node.children.map((child) => renderRepositoryNode(child, depth + 1))}</div>}
      </div>
    );
  };

  return (
    <section
      aria-label="مساحة تطوير MantiqatiX"
      dir="ltr"
      className="-mx-5 -my-5 flex min-h-[calc(100vh-5rem)] flex-col overflow-hidden bg-[#111318] text-slate-100 lg:-mx-8"
      data-testid="ai-studio-workspace"
    >
      <header className="flex min-h-[62px] flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#171a21] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-violet-600 text-white shadow-lg shadow-indigo-950/40">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0" dir="rtl">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-black text-white">MantiqatiX Studio</h2>
              <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[9px] font-bold text-emerald-200">
                مساحة تطوير
              </span>
            </div>
            <p className="truncate text-[10px] text-slate-400">بيئة تطوير شبيهة بتجربة AI Studio Build</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://github.com/MantiqatiX/mantiqatiX"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-[11px] font-bold text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>المستودع</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[10px] text-slate-400" dir="rtl">
            <CircleDot className={`h-3 w-3 ${repositoryStatus === 'ready' || repositoryStatus === 'partial' ? 'text-emerald-300' : repositoryStatus === 'loading' ? 'text-amber-300' : 'text-rose-300'}`} />
            {repositoryStatus === 'ready' ? 'GitHub • قراءة فقط' : repositoryStatus === 'partial' ? 'GitHub • قائمة جزئية' : repositoryStatus === 'loading' ? 'جارٍ تحميل الملفات' : 'تعذر الاتصال بـ GitHub'}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {filesPanelOpen && (
          <aside style={{ '--studio-files-width': `${filesPanelWidth}px` } as React.CSSProperties} className={`${mobilePane === 'files' ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-b border-white/10 bg-[#171a21] lg:flex lg:w-[var(--studio-files-width)] lg:border-b-0 lg:border-r`} dir="rtl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-black text-slate-200">
                <Files className="h-4 w-4 text-indigo-300" />
                ملفات المشروع
              </div>
              <button
                type="button"
                onClick={() => setFilesPanelOpen(false)}
                className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
                aria-label="إخفاء لوحة الملفات"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-3">
              <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/[0.04] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black text-emerald-200">مشاريعي المحلية</span>
                  <span className="text-[9px] text-slate-500">{localProjects.length}/12</span>
                </div>
                <select value={activeLocalProjectId} onChange={(event) => {
                  setActiveLocalProjectId(event.target.value);
                  setLocalProjectSearch('');
                  setExpandedLocalFolders(['src']);
                  setSelectedFile('');
                  setOpenFiles((files) => files.filter((item) => !item.startsWith(LOCAL_PROJECT_FILE_PREFIX)));
                  setFileContent('');
                  setDraftContent('');
                  setFileReadStatus('idle');
                }} aria-label="اختيار المشروع المحلي"
                  className="mt-2 w-full rounded-lg border border-white/10 bg-[#101217] px-2.5 py-2 text-[10px] text-slate-100 outline-none focus:border-emerald-400/60">
                  {localProjects.length === 0 && <option value="">لا توجد مشاريع بعد</option>}
                  {localProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" onClick={createLocalProject} className="rounded-lg bg-emerald-600/90 px-2.5 py-2 text-[9px] font-bold text-white hover:bg-emerald-500">+ مشروع جديد</button>
                  <button type="button" onClick={renameActiveLocalProject} disabled={!activeLocalProject} className="rounded-lg border border-white/10 px-2.5 py-2 text-[9px] font-bold text-slate-300 hover:bg-white/5 disabled:opacity-40">إعادة تسمية</button>
                  <button type="button" onClick={createLocalProjectFile} disabled={!activeLocalProject} className="rounded-lg border border-emerald-300/20 px-2.5 py-2 text-[9px] font-bold text-emerald-200 hover:bg-emerald-300/10 disabled:opacity-40">+ ملف</button>
                  <button type="button" onClick={createLocalProjectFolder} disabled={!activeLocalProject} className="rounded-lg border border-amber-300/20 px-2.5 py-2 text-[9px] font-bold text-amber-200 hover:bg-amber-300/10 disabled:opacity-40">+ مجلد</button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button type="button" onClick={duplicateActiveLocalProject} disabled={!activeLocalProject} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[9px] font-bold text-slate-300 hover:bg-white/5 disabled:opacity-40">
                    <Copy className="h-3 w-3" /> نسخة
                  </button>
                  <button type="button" onClick={exportActiveLocalProject} disabled={!activeLocalProject} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[9px] font-bold text-slate-300 hover:bg-white/5 disabled:opacity-40">
                    <Download className="h-3 w-3" /> تصدير
                  </button>
                  <button type="button" onClick={() => projectImportInputRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/20 px-2 py-1.5 text-[9px] font-bold text-emerald-200 hover:bg-emerald-300/10">
                    <Upload className="h-3 w-3" /> استيراد
                  </button>
                  <button type="button" onClick={deleteActiveLocalProject} disabled={!activeLocalProject} className="inline-flex items-center gap-1 rounded-lg border border-rose-300/20 px-2 py-1.5 text-[9px] font-bold text-rose-200 hover:bg-rose-300/10 disabled:opacity-40">
                    <Trash2 className="h-3 w-3" /> حذف
                  </button>
                </div>
                <input ref={projectImportInputRef} type="file" accept=".json,application/json" onChange={importLocalProjectFile} className="hidden" aria-label="استيراد مشروع MantiqatiX محلي" />
                {activeLocalProject && (
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
                    <div className="flex items-center justify-between text-[9px] text-slate-500">
                      <span>ملفات المشروع</span><span>{Object.keys(activeLocalProject.files).length} ملف</span>
                    </div>
                    <input
                      type="search"
                      value={localProjectSearch}
                      onChange={(event) => setLocalProjectSearch(event.target.value)}
                      placeholder="بحث داخل ملفات المشروع..."
                      aria-label="بحث داخل ملفات المشروع المحلي"
                      className="mt-2 w-full rounded-lg border border-white/10 bg-[#101217] px-2.5 py-2 text-[10px] text-slate-100 outline-none placeholder:text-slate-600 focus:border-emerald-400/60"
                      dir="auto"
                    />
                    <div className="max-h-64 space-y-1 overflow-y-auto">
                      {filteredLocalProjectTree.length > 0
                        ? filteredLocalProjectTree.map((node) => renderLocalProjectTreeNode(node))
                        : <p className="px-2 py-3 text-center text-[9px] text-slate-500">لا توجد ملفات تطابق البحث.</p>}
                    </div>
                  </div>
                )}
                <p className="mt-2 text-[9px] leading-4 text-emerald-100/60">المشاريع والملفات محفوظة محلياً على هذا المتصفح فقط ولا تُرفع إلى GitHub.</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <Folder className="h-4 w-4 text-amber-300" />
                  MantiqatiX
                </div>
                <p className="mt-1 break-all text-[10px] text-slate-500" dir="ltr">MantiqatiX/mantiqatiX</p>
                <a
                  href="https://github.com/MantiqatiX/mantiqatiX"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-indigo-300 hover:text-indigo-200"
                >
                  فتح المستودع على GitHub
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black text-slate-400">مستكشف الملفات</span>
                  <span className={`rounded-md px-2 py-1 text-[9px] font-bold ${repositoryStatus === 'ready' || repositoryStatus === 'partial' ? 'bg-emerald-300/10 text-emerald-200' : 'bg-amber-300/10 text-amber-200'}`}>
                    {repositoryStatus === 'ready' ? `${repositoryFiles.length} ملف` : repositoryStatus === 'partial' ? 'نتائج جزئية' : repositoryStatus === 'loading' ? 'تحميل...' : 'غير متاح'}
                  </span>
                </div>
                <input
                  type="search"
                  value={repositorySearch}
                  onChange={(event) => setRepositorySearch(event.target.value)}
                  placeholder="ابحث في ملفات المصدر..."
                  aria-label="البحث في ملفات المستودع"
                  className="w-full rounded-lg border border-white/10 bg-[#101217] px-3 py-2 text-[10px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-indigo-400/60"
                />
                <div className="max-h-[340px] space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/10 p-1.5">
                  {repositoryStatus === 'loading' && (
                    <p className="px-2 py-4 text-center text-[10px] text-slate-500">جارٍ قراءة قائمة الملفات العامة...</p>
                  )}
                  {repositoryStatus === 'error' && (
                    <div className="space-y-2 px-2 py-4 text-center">
                      <p className="text-[10px] leading-5 text-rose-200">تعذر تحميل شجرة الملفات. قد تكون خدمة GitHub غير متاحة أو وصلت إلى حد الطلبات العامة.</p>
                      <button type="button" onClick={() => setTreeReload((value) => value + 1)} className="text-[10px] font-bold text-indigo-300 hover:text-indigo-200">إعادة المحاولة</button>
                    </div>
                  )}
                  {(repositoryStatus === 'ready' || repositoryStatus === 'partial') && repositoryTree.map((node) => renderRepositoryNode(node))}
                  {(repositoryStatus === 'ready' || repositoryStatus === 'partial') && visibleRepositoryFiles.length === 0 && (
                    <p className="px-2 py-4 text-center text-[10px] text-slate-500">لا توجد ملفات مطابقة للبحث.</p>
                  )}
                </div>
                {repositoryWasTruncated && <p className="text-[9px] leading-4 text-amber-200">GitHub أعاد شجرة جزئية؛ قد لا تظهر جميع الملفات.</p>}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] text-slate-600">قراءة عامة فقط • بدون صلاحيات كتابة</span>
                  <button type="button" onClick={() => setTreeReload((value) => value + 1)} className="text-[9px] font-bold text-slate-400 hover:text-white">تحديث</button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[10px] font-black text-slate-400">
                    <History className="h-3.5 w-3.5" /> سجل المحادثات
                  </div>
                  <button type="button" onClick={startNewConversation} className="inline-flex items-center gap-1 rounded-lg border border-indigo-300/20 bg-indigo-400/10 px-2 py-1.5 text-[9px] font-bold text-indigo-200 hover:bg-indigo-400/15">
                    <Plus className="h-3 w-3" /> محادثة جديدة
                  </button>
                </div>
                <input type="search" value={conversationSearch} onChange={(event) => setConversationSearch(event.target.value)}
                  aria-label="البحث في المحادثات" placeholder="بحث في المحادثات..."
                  className="mt-2 w-full rounded-lg border border-white/10 bg-[#101217] px-3 py-2 text-[9px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-indigo-400/60" />
                <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                  {visibleConversations.length === 0 ? (
                    <p className="px-1 py-3 text-[9px] leading-5 text-slate-500">{localConversations.length === 0 ? 'ابدأ محادثة جديدة. سيتم حفظ سجلها محلياً في هذا المتصفح.' : 'لا توجد محادثات مطابقة.'}</p>
                  ) : visibleConversations.slice(0, 12).map((conversation) => (
                    <div key={conversation.id} className="space-y-1">
                      {editingConversationId === conversation.id ? (
                        <form onSubmit={(event) => { event.preventDefault(); saveConversationRename(conversation.id); }} className="flex items-center gap-1 rounded-lg border border-indigo-300/20 bg-indigo-400/5 p-1">
                          <input autoFocus value={editingConversationTitle} onChange={(event) => setEditingConversationTitle(event.target.value)} maxLength={80}
                            aria-label="اسم المحادثة" className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-[9px] text-slate-100 outline-none" />
                          <button type="submit" disabled={!editingConversationTitle.trim()} className="rounded-md px-2 py-1.5 text-[9px] font-bold text-emerald-200 hover:bg-emerald-400/10 disabled:opacity-40">حفظ</button>
                          <button type="button" onClick={() => setEditingConversationId(null)} className="rounded-md px-2 py-1.5 text-[9px] text-slate-400 hover:bg-white/5">إلغاء</button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-1 rounded-lg px-1 py-1 hover:bg-white/5">
                          <button type="button" onClick={() => selectConversation(conversation)} aria-current={activeConversationId === conversation.id ? 'page' : undefined}
                            className={'flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-right transition ' + (activeConversationId === conversation.id ? 'text-indigo-100' : 'text-slate-400 hover:text-slate-200')}>
                            <MessageSquare className="h-3 w-3 shrink-0" />
                            <span className="min-w-0 flex-1 truncate text-[9px]">{conversation.title}</span>
                            <span className="shrink-0 text-[8px] text-slate-600">{conversation.messages.length}</span>
                          </button>
                          <button type="button" onClick={() => beginConversationRename(conversation)} aria-label={'إعادة تسمية ' + conversation.title}
                            className="rounded-md p-1.5 text-slate-600 hover:bg-indigo-400/10 hover:text-indigo-200">تسمية</button>
                          <button type="button" onClick={() => { setPendingDeleteConversationId(conversation.id); setEditingConversationId(null); }} aria-label={'حذف ' + conversation.title}
                            className="rounded-md p-1.5 text-slate-600 hover:bg-rose-400/10 hover:text-rose-200">حذف</button>
                        </div>
                      )}
                      {pendingDeleteConversationId === conversation.id && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-300/15 bg-rose-400/5 px-2 py-1.5">
                          <span className="text-[8px] text-rose-200">تأكيد حذف المحادثة محلياً؟</span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => deleteConversation(conversation.id)} className="rounded-md bg-rose-500/15 px-2 py-1 text-[8px] font-bold text-rose-200">تأكيد</button>
                            <button type="button" onClick={() => setPendingDeleteConversationId(null)} className="rounded-md px-2 py-1 text-[8px] text-slate-400 hover:bg-white/5">إلغاء</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[8px] leading-4 text-slate-600">حفظ محلي على هذا المتصفح فقط، وليس على خادم أو حساب سحابي.</p>
              </div>
            </div>

            <div className="mt-auto border-t border-white/10 p-3">
              <button
                type="button"
                disabled
                className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[11px] font-bold text-slate-500 opacity-70"
                title="يتطلب ربط خدمة إدارة المشروعات"
              >
                <Plus className="h-4 w-4" />
                مشروع جديد
              </button>
            </div>
          </aside>
        )}
        {filesPanelOpen && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="تغيير عرض لوحة الملفات"
            aria-valuemin={196}
            aria-valuemax={420}
            aria-valuenow={filesPanelWidth}
            tabIndex={0}
            onKeyDown={(event) => adjustPanelWidthByKeyboard('files', event)}
            onPointerDown={(event) => startPanelResize('files', event)}
            onPointerMove={updatePanelResize}
            onPointerUp={finishPanelResize}
            onPointerCancel={finishPanelResize}
            className="group hidden w-2 shrink-0 cursor-col-resize items-center justify-center bg-[#171a21] text-slate-600 transition hover:bg-indigo-500/15 hover:text-indigo-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 lg:flex"
          >
            <GripVertical className="h-5 w-3 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />
          </div>
        )}

        <main className={`${mobilePane === 'workspace' ? 'flex' : 'hidden'} min-h-[520px] min-w-0 flex-1 flex-col bg-[#111318] lg:flex`}>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#171a21] px-3 py-2.5">
            <div className="flex items-center gap-2">
              {!filesPanelOpen && (
                <button
                  type="button"
                  onClick={() => setFilesPanelOpen(true)}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  aria-label="إظهار لوحة الملفات"
                >
                  <Files className="h-4 w-4" />
                </button>
              )}
              <div className="text-[11px] font-bold text-slate-300" dir="rtl">مساحة العمل <span className="px-1.5 text-slate-600">/</span> مشروع MantiqatiX</div>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/20 p-1">
              {(['preview', 'code', 'split', 'changes'] as WorkspaceSurface[]).map((item) => {
                const Icon = item === 'preview' ? Eye : item === 'code' ? Code2 : item === 'split' ? Monitor : History;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSurface(item)}
                    aria-pressed={surface === item}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-bold transition ${surface === item ? 'bg-indigo-500/20 text-indigo-200 shadow-inner' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {surfaceLabels[item]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <div className="mr-1 hidden items-center gap-1 rounded-lg border border-white/10 p-1 sm:flex">
                {([
                  ['desktop', Monitor],
                  ['tablet', Tablet],
                  ['mobile', Smartphone],
                ] as const).map(([size, Icon]) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setPreviewSize(size)}
                    aria-label={size === 'desktop' ? 'عرض الكمبيوتر' : size === 'tablet' ? 'عرض التابلت' : 'عرض الهاتف'}
                    aria-pressed={previewSize === size}
                    className={`rounded-md p-1.5 transition ${previewSize === size ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-200'}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
              {!assistantPanelOpen && (
                <button
                  type="button"
                  onClick={() => setAssistantPanelOpen(true)}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  aria-label="إظهار لوحة المساعد"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-auto bg-[radial-gradient(circle_at_top,#202638_0%,#111318_55%)] p-4 sm:p-7">
            {surface === 'preview' && (
              <div className={`${previewFullscreen ? 'fixed inset-3 z-[70] flex h-[calc(100vh-1.5rem)] w-auto max-w-none' : `flex h-full min-h-[440px] w-full ${previewWidths[previewSize]}`} flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#f8fafc] shadow-2xl transition-all`}>

                <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-400" />
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    </div>
                    <div className="ml-2 flex min-w-0 items-center gap-2 rounded-lg bg-slate-100 px-3 py-1 text-[10px] text-slate-500" dir="ltr">
                      <LockKeyhole className="h-3 w-3 shrink-0" />
                      <span className="max-w-[250px] truncate">{previewSourcePath || selectedFile || 'sandbox://preview'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={runHtmlPreview}
                      disabled={!canRunHtmlPreviewNow}
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-[10px] font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      تحديث المعاينة
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFullscreen((value) => !value)}
                      aria-label={previewFullscreen ? 'إنهاء ملء الشاشة' : 'توسيع المعاينة إلى ملء الشاشة'}
                      aria-pressed={previewFullscreen}
                      title={previewFullscreen ? 'إنهاء ملء الشاشة (Esc)' : 'ملء الشاشة'}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100"
                    >
                      {previewFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                {previewDocument ? (
                  <iframe
                    key={previewRevision}
                    title="معاينة HTML معزولة لمشروع MantiqatiX"
                    srcDoc={previewDocument}
                    ref={previewFrameRef}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    className="min-h-0 w-full flex-1 border-0 bg-white"
                    data-testid="ai-studio-sandbox-preview"
                  />
                ) : (
                  <div className="flex flex-1 items-center justify-center overflow-auto bg-[radial-gradient(circle_at_top,#edf2ff_0%,#f8fafc_60%)] p-6 text-center" dir="rtl">
                    <div className="max-w-lg">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                        <Eye className="h-8 w-8" />
                      </div>
                      <h3 className="mt-5 text-base font-black text-slate-900">معاينة HTML حقيقية داخل Sandbox معزول</h3>
                      <p className="mt-2 text-xs leading-6 text-slate-500">
                        افتح ملف HTML من مستكشف الملفات ثم اضغط تشغيل المعاينة. يتم تشغيل المسودة داخل iframe معزول بلا وصول إلى ملفات الصفحة أو جلسة المستخدم.
                      </p>
                      <div className="mt-4 rounded-xl border border-indigo-100 bg-white p-3 text-right">
                        <p className="text-[10px] font-bold text-slate-700">حدود المعاينة الحالية</p>
                        <p className="mt-1 text-[10px] leading-5 text-slate-500">
                          تدعم ملفات HTML المستقلة ومحتواها الداخلي من CSS وJavaScript. لا تشغّل React/Vite أو TypeScript أو الحزم الخارجية بعد.
                        </p>
                      </div>
                      {fileReadStatus === 'loaded' && !/\.html?$/i.test(selectedFile) && (
                        <p className="mt-3 text-[10px] font-bold text-amber-700">الملف المحدد ليس HTML. اختر ملف .html للمعاينة.</p>
                      )}
                      {fileReadStatus === 'loaded' && /\.html?$/i.test(selectedFile) && (
                        <button type="button" onClick={runHtmlPreview} disabled={!canRunHtmlPreviewNow} className="mt-4 rounded-xl bg-indigo-600 px-5 py-3 text-[11px] font-bold text-white hover:bg-indigo-500 disabled:opacity-40">
                          تشغيل الملف المحدد
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {renderPreviewDiagnostics()}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 text-[9px] text-slate-500" dir="rtl">
                  <span>Sandbox: scripts only • no same-origin • no network requests</span>
                  <span>{previewDocument ? 'المسودة المعروضة: ' + previewSourcePath : 'لم يتم تشغيل ملف بعد'}</span>
                </div>
              </div>
            )}

            {surface === 'code' && (
              <div className="flex h-full min-h-[440px] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#171a21]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2 text-[10px] text-slate-300">
                    <FileCode2 className="h-4 w-4 shrink-0 text-indigo-300" />
                    <span className="truncate" dir="ltr">{selectedFile || 'لم يتم اختيار ملف'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {fileReadStatus === 'loaded' && draftContent !== fileContent && (
                      <span className="rounded-md border border-amber-300/20 bg-amber-300/10 px-2 py-1 text-[9px] font-bold text-amber-200">تغييرات غير محفوظة</span>
                    )}
                    {canFormatSelectedSource && (
                      <button type="button" onClick={formatSelectedDraft} aria-keyshortcuts="Control+Shift+F Meta+Shift+F"
                        className="rounded-md border border-indigo-300/20 px-2.5 py-1.5 text-[9px] font-bold text-indigo-200 hover:bg-indigo-300/10">{inferSourceLanguage(selectedEditorPath) === 'json' ? 'تنسيق JSON' : 'تنسيق HTML'}</button>
                    )}
                    {fileReadStatus === 'loaded' && (
                      <button type="button" onClick={saveWorkspaceDraft} aria-keyshortcuts="Control+S Meta+S" disabled={draftContent === fileContent}
                        className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-[9px] font-bold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40">{selectedLocalProjectFile ? 'حفظ المشروع' : 'حفظ المسودة'}</button>
                    )}
                    <span className="rounded-md border border-white/10 px-2 py-1 text-[9px] font-bold text-slate-400">تحرير محلي</span>
                  </div>
                </div>
                {formattingError && <p role="alert" className="border-b border-rose-300/20 bg-rose-300/5 px-4 py-2 text-[9px] text-rose-200">{formattingError}</p>}
                {openFiles.length > 0 && (
                  <div role="tablist" aria-label="الملفات المفتوحة" className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 bg-black/10 px-2 py-1.5" dir="ltr">
                    {openFiles.map((path) => (
                      <div key={path} role="presentation" className={'flex shrink-0 items-center rounded-lg border ' + (selectedFile === path ? 'border-indigo-300/25 bg-indigo-400/10' : 'border-transparent bg-transparent hover:bg-white/5')}>
                        <button type="button" role="tab" aria-selected={selectedFile === path}
                          onClick={() => { setSelectedFile(path); setSurface('code'); setMobilePane('workspace'); }}
                          title={path} className={'max-w-[180px] truncate px-2.5 py-2 text-[10px] font-mono ' + (selectedFile === path ? 'text-indigo-100' : 'text-slate-400')}>
                          {path.split('/').pop()}
                        </button>
                        <button type="button" onClick={() => closeRepositoryFile(path)}
                          aria-label={'إغلاق الملف ' + path.split('/').pop()} title="إغلاق التبويب"
                          className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {fileReadStatus === 'loading' && <div className="flex flex-1 items-center justify-center text-xs text-slate-500">جارٍ تحميل محتوى الملف...</div>}
                {fileReadStatus === 'error' && <div role="alert" className="flex flex-1 items-center justify-center p-6 text-center text-xs leading-6 text-rose-200">تعذر قراءة الملف من GitHub. اختر ملفاً آخر أو أعد المحاولة من مستكشف الملفات.</div>}
                {fileReadStatus === 'idle' && <div className="flex flex-1 items-center justify-center p-6 text-center text-xs leading-6 text-slate-500">اختر ملفاً من مستكشف الملفات لعرض محتواه وتحرير مسودة محلية.</div>}
                {fileReadStatus === 'loaded' && (
                  <div className="flex min-h-0 flex-1 overflow-hidden bg-[#101217]">
                    <div aria-hidden="true" className="w-12 shrink-0 overflow-hidden border-r border-white/10 bg-black/15 pt-4 text-right font-mono text-[11px] leading-6 text-slate-600">
                      <div style={{ transform: 'translateY(-' + editorScrollTop + 'px)' }}>
                        {Array.from({ length: editorLineCount }, (_, index) => (
                          <div key={index + 1} className="px-2">{index + 1}</div>
                        ))}
                      </div>
                    </div>
                    <SyntaxHighlightedEditor
                      path={selectedLocalProjectFile?.path ?? selectedFile}
                      value={draftContent}
                      maxLength={180000}
                      ariaLabel={`تحرير مسودة الملف ${selectedFile}`}
                      onChange={(value) => {
                        setDraftContent(value);

                        setEditorSaveNotice('');
                        if (!writeLocalDraft(selectedFile, value, fileContent)) setFormattingError('مساحة المسودات المحلية ممتلئة. احفظ التعديلات أو احذف مسودات قديمة قبل المتابعة.');
                        else setFormattingError('');
                      }}
                      onScrollPositionChange={setEditorScrollTop}
                    />
                  </div>
                )}
                {editorSaveNotice && <p role="status" className="border-t border-emerald-300/20 bg-emerald-300/5 px-4 py-2 text-[9px] text-emerald-200">{editorSaveNotice}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2 text-[9px] text-slate-500" dir="rtl">
                  <span>{selectedLocalProjectFile ? 'ملف مشروع محلي • احفظ التغييرات داخل المشروع' : 'المصدر من main العامة • المسودة محفوظة محلياً على هذا المتصفح'} <span className="text-slate-600">• Ctrl/⌘+S حفظ • Ctrl/⌘+Shift+F تنسيق</span></span>
                  {fileReadStatus === 'loaded' && draftContent !== fileContent && (
                    <button type="button" onClick={() => { setDraftContent(fileContent); writeLocalDraft(selectedFile, fileContent, fileContent); setEditorSaveNotice(''); }} className="font-bold text-amber-200 hover:text-amber-100">
                      تجاهل التعديلات المحلية
                    </button>
                  )}
                </div>
              </div>
            )}

            {surface === 'split' && (
              <div className="grid h-full min-h-[560px] w-full grid-cols-1 gap-3 overflow-y-auto xl:grid-cols-2 xl:overflow-hidden">
                <section className="flex min-h-[360px] min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#171a21]" aria-label="محرر الكود">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5" dir="rtl">
                    <div className="min-w-0">
                      <p className="text-[10px] font-black text-slate-200">المحرر</p>
                      <p className="max-w-[320px] truncate text-[9px] text-slate-500" dir="ltr">{selectedFile || 'لم يتم اختيار ملف'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canFormatSelectedSource && (
                        <button type="button" onClick={formatSelectedDraft} aria-keyshortcuts="Control+Shift+F Meta+Shift+F" className="rounded-lg border border-indigo-300/20 px-3 py-2 text-[9px] font-bold text-indigo-200 hover:bg-indigo-300/10">{inferSourceLanguage(selectedEditorPath) === 'json' ? 'تنسيق JSON' : 'تنسيق HTML'}</button>
                      )}
                      {fileReadStatus === 'loaded' && (
                        <button type="button" onClick={saveWorkspaceDraft} aria-keyshortcuts="Control+S Meta+S" disabled={draftContent === fileContent}
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-[9px] font-bold text-white hover:bg-emerald-500 disabled:opacity-40">{selectedLocalProjectFile ? 'حفظ المشروع' : 'حفظ المسودة'}</button>
                      )}
                      <button type="button" onClick={() => setSurface('code')} className="rounded-lg border border-white/10 px-3 py-2 text-[9px] font-bold text-slate-300 hover:bg-white/5">فتح المحرر كاملاً</button>
                    </div>
                  </header>
                  {formattingError && <p role="alert" className="border-b border-rose-300/20 bg-rose-300/5 px-3 py-2 text-[9px] text-rose-200">{formattingError}</p>}
                  {editorSaveNotice && <p role="status" className="border-b border-emerald-300/20 bg-emerald-300/5 px-3 py-2 text-[9px] text-emerald-200">{editorSaveNotice}</p>}
                  {fileReadStatus === 'loaded' ? (
                    <div className="flex min-h-0 flex-1 overflow-hidden">
                      <div aria-hidden="true" className="w-10 shrink-0 overflow-hidden border-r border-white/10 bg-black/15 pt-4 text-right font-mono text-[10px] leading-6 text-slate-600">
                        <div style={{ transform: 'translateY(-' + editorScrollTop + 'px)' }}>
                          {Array.from({ length: editorLineCount }, (_, index) => <div key={index + 1} className="px-2">{index + 1}</div>)}
                        </div>
                      </div>
                      <SyntaxHighlightedEditor
                        path={selectedLocalProjectFile?.path ?? selectedFile}
                        value={draftContent}
                        maxLength={180000}
                        ariaLabel={`تحرير مسودة الملف ${selectedFile} في العرض المقسوم`}
                        onChange={(value) => {
                          setDraftContent(value);

                          setEditorSaveNotice('');
                          if (!writeLocalDraft(selectedFile, value, fileContent)) setFormattingError('مساحة المسودات المحلية ممتلئة. احفظ التعديلات أو احذف مسودات قديمة قبل المتابعة.');
                        else setFormattingError('');
                        }}
                        onScrollPositionChange={setEditorScrollTop}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-1 items-center justify-center p-6 text-center text-[10px] leading-5 text-slate-500">اختر ملفاً من مستكشف الملفات لبدء التحرير.</div>
                  )}
                </section>

                <section className={`mx-auto flex min-h-[360px] w-full min-w-0 ${previewWidths[previewSize]} flex-col overflow-hidden rounded-2xl border border-white/10 bg-white`} aria-label="معاينة المشروع">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5" dir="rtl">
                    <div className="min-w-0">
                      <p className="text-[10px] font-black text-slate-800">المعاينة المباشرة</p>
                      <p className="max-w-[300px] truncate text-[9px] text-slate-500" dir="ltr">{previewSourcePath || selectedFile || 'sandbox://preview'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {previewDocument && previewSourcePath === selectedFile && previewContentSnapshot !== draftContent && (
                        <span className="rounded-md bg-amber-100 px-2 py-1 text-[9px] font-bold text-amber-800">المعاينة قديمة</span>
                      )}
                      <button type="button" onClick={runHtmlPreview} disabled={!canRunHtmlPreviewNow}
                        className="rounded-lg bg-indigo-600 px-3 py-2 text-[9px] font-bold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400">
                        تشغيل / تحديث
                      </button>
                    </div>
                  </header>
                  {previewDocument && previewSourcePath === selectedFile ? (
                    <iframe
                      key={previewRevision}
                      title="معاينة HTML في وضع تقسيم المحرر"
                      srcDoc={previewDocument}
                      ref={previewFrameRef}
                      sandbox="allow-scripts"
                      referrerPolicy="no-referrer"
                      className="min-h-0 w-full flex-1 border-0 bg-white"
                    />
                  ) : (
                    <div className="flex flex-1 items-center justify-center p-6 text-center" dir="rtl">
                      <div className="max-w-sm">
                        <Eye className="mx-auto h-9 w-9 text-indigo-500" />
                        <p className="mt-3 text-xs font-bold text-slate-800">المعاينة معزولة</p>
                        <p className="mt-2 text-[10px] leading-5 text-slate-500">اختر ملف HTML ثم اضغط تشغيل / تحديث. لن يتم تنفيذ ملفات TypeScript أو الحزم الخارجية.</p>
                      </div>
                    </div>
                  )}
                  {renderPreviewDiagnostics()}
                  <footer className="border-t border-slate-200 bg-white px-3 py-2 text-[9px] text-slate-500" dir="rtl">Sandbox معزول • لا وصول إلى جلسة المستخدم أو ملفات الصفحة</footer>
                </section>
              </div>
            )}

            {surface === 'changes' && (
              <div className="flex h-full min-h-[440px] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#171a21]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3" dir="rtl">
                  <div className="flex items-center gap-2 text-xs font-black text-white">
                    <History className="h-4 w-4 text-indigo-300" />
                    مراجعة المسودة المحلية
                  </div>
                  <span className={`rounded-md px-2 py-1 text-[9px] font-bold ${draftContent !== fileContent && fileReadStatus === 'loaded' ? 'bg-amber-300/10 text-amber-200' : 'bg-emerald-300/10 text-emerald-200'}`}>
                    {fileReadStatus !== 'loaded' ? 'لا يوجد ملف' : draftContent !== fileContent ? 'تعديلات محلية غير منشورة على GitHub' : 'لا توجد تعديلات'}
                  </span>
                </div>
                {pendingProposal ? (
                  <div className="flex min-h-0 flex-1 flex-col gap-3 p-3" dir="rtl">
                    <div className="rounded-xl border border-indigo-300/20 bg-indigo-400/5 p-3">
                      <p className="text-[9px] font-black text-indigo-200">مقترح Gemini — ينتظر موافقتك</p>
                      <h4 className="mt-2 text-xs font-black text-white">{pendingProposal.summary}</h4>
                      <p className="mt-2 break-all text-[9px] text-slate-400" dir="ltr">{pendingProposal.path}</p>
                    </div>
                    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
                      <div className="flex min-h-[190px] flex-col overflow-hidden rounded-xl border border-white/10">
                        <div className="border-b border-white/10 bg-black/20 px-3 py-2 text-[9px] font-bold text-slate-400">المسودة قبل المقترح</div>
                        <pre className="min-h-0 flex-1 overflow-auto bg-[#101217] p-3 text-left font-mono text-[10px] leading-5 text-slate-400" dir="ltr"><code>{pendingProposal.before}</code></pre>
                      </div>
                      <div className="flex min-h-[190px] flex-col overflow-hidden rounded-xl border border-indigo-300/20">
                        <div className="border-b border-indigo-300/10 bg-indigo-300/5 px-3 py-2 text-[9px] font-bold text-indigo-200">نسخة Gemini المقترحة</div>
                        <pre className="min-h-0 flex-1 overflow-auto bg-[#101217] p-3 text-left font-mono text-[10px] leading-5 text-slate-200" dir="ltr"><code>{pendingProposal.content}</code></pre>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <p className="max-w-md text-[9px] leading-5 text-amber-200">
                        الموافقة تستبدل المسودة المحلية المفتوحة فقط. لا يتم حفظ أي شيء على GitHub أو تشغيل الكود.
                      </p>
                      {pendingProposal.before !== draftContent && (
                        <p role="alert" className="mt-2 text-[9px] leading-5 text-rose-200">
                          تغيرت المسودة بعد إنشاء المقترح. تم تعطيل القبول حتى لا تُستبدل تعديلات أحدث؛ ارفض المقترح واطلب واحداً جديداً.
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setPendingProposal(null)} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-slate-300 hover:bg-white/5">
                          رفض المقترح
                        </button>
                        <button
                          type="button"
                          disabled={pendingProposal.path !== selectedFile || fileReadStatus !== 'loaded' || pendingProposal.before !== draftContent}
                          onClick={() => {
                            if (pendingProposal.path !== selectedFile || fileReadStatus !== 'loaded' || pendingProposal.before !== draftContent) return;
                            const approval = approveLocalChangeProposal(selectedFile, pendingProposal, draftContent);
                            if (!approval.ok) return;
                            setDraftContent(approval.content);
                            writeLocalDraft(selectedFile, approval.content, fileContent);
                            setPendingProposal(null);
                            setSurface('code');
                          }}
                          className="rounded-lg bg-indigo-600 px-3 py-2 text-[10px] font-bold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          قبول وإضافة للمسودة
                        </button>
                      </div>
                    </div>
                  </div>
                ) : fileReadStatus !== 'loaded' ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-6 text-center" dir="rtl">
                    <History className="h-9 w-9 text-slate-600" />
                    <p className="mt-3 text-xs font-bold text-slate-300">اختر ملفاً أولاً</p>
                    <p className="mt-2 text-[10px] leading-5 text-slate-500">ستظهر هنا مقارنة النسخة العامة بالمسودة التي حررتها داخل الصفحة.</p>
                  </div>
                ) : draftContent === fileContent ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-6 text-center" dir="rtl">
                    <CircleDot className="h-9 w-9 text-emerald-300" />
                    <p className="mt-3 text-xs font-bold text-slate-300">لا توجد تغييرات محلية</p>
                    <p className="mt-2 text-[10px] leading-5 text-slate-500">عند تحرير الملف ستظهر مقارنة النص الأصلي والمسودة هنا.</p>
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col gap-3 p-3" dir="rtl">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span className="break-all" dir="ltr">{selectedFile}</span>
                      <span>{countChangedLines(fileContent, draftContent)} سطراً مختلفاً تقريبياً</span>
                    </div>
                    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
                      <div className="flex min-h-[180px] flex-col overflow-hidden rounded-xl border border-white/10">
                        <div className="border-b border-white/10 bg-black/20 px-3 py-2 text-[9px] font-bold text-slate-400">الأصل من GitHub</div>
                        <pre className="min-h-0 flex-1 overflow-auto bg-[#101217] p-3 text-left font-mono text-[10px] leading-5 text-slate-400" dir="ltr"><code>{fileContent}</code></pre>
                      </div>
                      <div className="flex min-h-[180px] flex-col overflow-hidden rounded-xl border border-amber-300/20">
                        <div className="border-b border-amber-300/10 bg-amber-300/5 px-3 py-2 text-[9px] font-bold text-amber-200">المسودة المحلية</div>
                        <pre className="min-h-0 flex-1 overflow-auto bg-[#101217] p-3 text-left font-mono text-[10px] leading-5 text-slate-200" dir="ltr"><code>{draftContent}</code></pre>
                      </div>
                    </div>
                    <div className="space-y-2 border-t border-white/10 pt-3" dir="rtl">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="max-w-sm text-[9px] leading-5 text-amber-200">التصدير محلي فقط. لا يتم حفظ أو دفع أي شيء إلى GitHub.</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={handleExportPatch} className="rounded-lg border border-indigo-300/20 px-3 py-2 text-[10px] font-bold text-indigo-200 hover:bg-indigo-300/10">
                            تنزيل Patch
                          </button>
                          <button type="button" onClick={handleDownloadDraft} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-slate-300 hover:bg-white/5">
                            تنزيل الملف المعدل
                          </button>
                          <button type="button" onClick={() => { setDraftContent(fileContent); setPatchExportError(''); }} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-slate-300 hover:bg-white/5">
                            التراجع عن كل التعديلات
                          </button>
                        </div>
                      </div>
                      {patchExportError && <p role="alert" className="text-[9px] leading-5 text-amber-200">{patchExportError}</p>}
                    </div>
                  </div>
                )}
              </div>
            )}

            
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#171a21] px-4 py-2.5 text-[10px] text-slate-500">
            <div className="flex items-center gap-2">
              <CircleDot className="h-3 w-3 text-amber-300" />
              <span>المعاينة: غير متصلة</span>
              <span className="text-slate-700">•</span>
              <span>المحرر: {fileReadStatus === 'loaded' ? (draftContent !== fileContent ? 'مسودة محلية' : 'جاهز') : 'غير محدد'}</span>
            </div>
            <span>المصدر من GitHub للقراءة فقط • المسودات محفوظة محلياً في هذا المتصفح</span>
          </footer>
        </main>

        {assistantPanelOpen && (
          <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="تغيير عرض لوحة المساعد"
            aria-valuemin={276}
            aria-valuemax={480}
            aria-valuenow={assistantPanelWidth}
            tabIndex={0}
            onKeyDown={(event) => adjustPanelWidthByKeyboard('assistant', event)}
            onPointerDown={(event) => startPanelResize('assistant', event)}
            onPointerMove={updatePanelResize}
            onPointerUp={finishPanelResize}
            onPointerCancel={finishPanelResize}
            className="group hidden w-2 shrink-0 cursor-col-resize items-center justify-center bg-[#171a21] text-slate-600 transition hover:bg-indigo-500/15 hover:text-indigo-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 lg:flex"
          >
            <GripVertical className="h-5 w-3 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />
          </div>
          <aside style={{ '--studio-assistant-width': `${assistantPanelWidth}px` } as React.CSSProperties} className={`${mobilePane === 'assistant' ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-t border-white/10 bg-[#171a21] lg:flex lg:w-[var(--studio-assistant-width)] lg:border-l lg:border-t-0`} dir="rtl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-white">مساعد Gemini</h3>
                  <p className="text-[9px] text-slate-500">مساعدة تطوير مرتبطة بالكود المحدد</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssistantPanelOpen(false)}
                className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
                aria-label="إخفاء لوحة المساعد"
              >
                <PanelRightClose className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-4">
              {assistantMessages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-2 py-8 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-300/15 bg-indigo-400/10 text-indigo-200">
                    <MessageSquare className="h-6 w-6" />
                  </div>
                  <h4 className="mt-4 text-xs font-black text-slate-200">مساعد تطوير MantiqatiX</h4>
                  <p className="mt-2 text-[10px] leading-6 text-slate-500">
                    اسأل عن الملفات أو اطلب شرحاً أو اقتراحاً لتعديل. عند تحديد ملف، يمكن إرساله كسياق للمحادثة.
                  </p>
                  <div className={`mt-4 flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-bold ${assistantEnabled ? 'border-emerald-300/20 bg-emerald-300/10 text-emerald-200' : 'border-amber-300/20 bg-amber-300/10 text-amber-200'}`}>
                    <CircleDot className="h-3 w-3" />
                    {assistantEnabled ? 'بوابة Gemini مفعّلة في إعدادات التطبيق' : 'Gemini متوقف حتى اكتمال إعدادات النشر'}
                  </div>
                </div>
              ) : assistantMessages.map((message, index) => (
                <div key={index} className={`max-w-full rounded-xl px-3 py-2.5 text-[11px] leading-6 ${message.role === 'user' ? 'ml-4 border border-indigo-400/20 bg-indigo-500/15 text-indigo-50' : 'mr-2 border border-white/10 bg-[#101217] text-slate-200'}`}>
                  <div className="mb-1 text-[9px] font-black text-slate-500">{message.role === 'user' ? 'أنت' : 'Gemini'}</div>
                  <pre className="whitespace-pre-wrap break-words font-sans">{message.text}</pre>
                </div>
              ))}
              {assistantSending && (
                <div className="mr-2 rounded-xl border border-white/10 bg-[#101217] px-3 py-3 text-[10px] text-indigo-200">
                  جاري إرسال الطلب إلى Gemini...
                </div>
              )}
              {assistantError && (
                <div role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/10 px-3 py-2 text-[10px] leading-5 text-rose-200">
                  {assistantError}
                </div>
              )}
            </div>

            <form onSubmit={handleSendAssistantMessage} className="space-y-3 border-t border-white/10 p-3">
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/15 p-1">
                <button
                  type="button"
                  onClick={() => setAssistantMode('chat')}
                  aria-pressed={assistantMode === 'chat'}
                  className={`flex-1 rounded-lg px-2 py-2 text-[9px] font-bold transition ${assistantMode === 'chat' ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-500 hover:text-white'}`}
                >
                  محادثة
                </button>
                <button
                  type="button"
                  onClick={() => setAssistantMode('propose_changes')}
                  disabled={fileReadStatus !== 'loaded' || !selectedFile || draftContent.length > 16000}
                  aria-pressed={assistantMode === 'propose_changes'}
                  className={`flex-1 rounded-lg px-2 py-2 text-[9px] font-bold transition ${assistantMode === 'propose_changes' ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-500 hover:text-white'} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  اقتراح تعديل للملف
                </button>
              </div>
              {assistantMode === 'propose_changes' && draftContent.length > 16000 && (
                <p role="alert" className="rounded-lg border border-amber-300/15 bg-amber-300/5 px-3 py-2 text-[9px] leading-5 text-amber-200">
                  لا يمكن اقتراح تعديل لهذا الملف لأن حجمه يتجاوز حد السياق الكامل 16 ألف حرف. استخدم المحادثة للشرح دون إنشاء مقترح.
                </p>
              )}
              {selectedFile && fileReadStatus === 'loaded' && (
                <div className="flex items-center gap-2 rounded-lg border border-indigo-300/15 bg-indigo-400/5 px-2.5 py-2 text-[9px] text-indigo-200">
                  <FileCode2 className="h-3 w-3 shrink-0" />
                  <span className="truncate" dir="ltr">{selectedFile}</span>
                  <span className="mr-auto shrink-0">مرفق للسياق</span>
                </div>
              )}
              <label htmlFor="ai-studio-prompt" className="sr-only">اكتب طلب تطوير</label>
              <textarea
                id="ai-studio-prompt"
                rows={3}
                value={assistantDraft}
                onChange={(event) => setAssistantDraft(event.target.value)}
                disabled={!assistantEnabled || assistantSending}
                maxLength={8000}
                placeholder={assistantEnabled ? (assistantMode === 'propose_changes' ? 'اشرح التعديل المطلوب على الملف المفتوح...' : 'اسأل عن الكود أو اكتب طلب تطوير...') : 'يتطلب تفعيل بوابة Gemini بعد نشر الدالة وضبط الإعدادات...'}
                className="w-full resize-none rounded-xl border border-white/10 bg-[#101217] p-3 text-xs text-slate-300 outline-none placeholder:text-slate-600 focus:border-indigo-400/60 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] leading-4 text-slate-500">
                  {assistantEnabled ? (assistantMode === 'propose_changes' ? 'سيُعرض مقترح واحد للمراجعة. لن يتغير الملف إلا بعد قبولك.' : 'الرد استشاري فقط؛ لا يتم تعديل الملفات أو تشغيلها.') : 'يلزم نشر ai-studio-assist وضبط GEMINI_API_KEY وVITE_AI_STUDIO_ENABLED.'}
                </span>
                <button
                  type="submit"
                  disabled={!assistantEnabled || assistantSending || !assistantDraft.trim() || (assistantMode === 'propose_changes' && (fileReadStatus !== 'loaded' || draftContent.length > 16000))}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="إرسال الطلب إلى Gemini"
                >
                  {assistantSending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                </button>
              </div>
            </form>
          </aside>
          </>
        )}
      </div>

      <nav aria-label="تنقل مساحة التطوير على الهاتف" className="grid grid-cols-3 gap-1 border-t border-white/10 bg-[#171a21] p-2 lg:hidden" dir="rtl">
        <button
          type="button"
          onClick={() => { setFilesPanelOpen(true); setMobilePane('files'); }}
          aria-current={mobilePane === 'files' ? 'page' : undefined}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-[10px] font-bold transition ${mobilePane === 'files' ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-400 hover:bg-white/5'}`}
        >
          <Files className="h-4 w-4" /> الملفات
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('workspace')}
          aria-current={mobilePane === 'workspace' ? 'page' : undefined}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-[10px] font-bold transition ${mobilePane === 'workspace' ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-400 hover:bg-white/5'}`}
        >
          <Eye className="h-4 w-4" /> مساحة العمل
        </button>
        <button
          type="button"
          onClick={() => { setAssistantPanelOpen(true); setMobilePane('assistant'); }}
          aria-current={mobilePane === 'assistant' ? 'page' : undefined}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-[10px] font-bold transition ${mobilePane === 'assistant' ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-400 hover:bg-white/5'}`}
        >
          <MessageSquare className="h-4 w-4" /> المساعد
        </button>
      </nav>
    </section>
  );
};
