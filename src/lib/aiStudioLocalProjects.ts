export type LocalStudioProject = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  files: Record<string, string>;
};

export type LocalProjectResult =
  | { ok: true; projects: LocalStudioProject[]; project?: LocalStudioProject }
  | { ok: false; reason: "invalid_name" | "invalid_path" | "duplicate" | "not_found" | "file_limit" | "size_limit" | "invalid_archive" };

export const LOCAL_STUDIO_PROJECTS_KEY = "mantiqatix:ai-studio:projects:v1";
export const LOCAL_STUDIO_MAX_PROJECTS = 12;
export const LOCAL_STUDIO_MAX_FILES = 100;
export const LOCAL_STUDIO_MAX_FILE_CHARS = 180_000;
export const LOCAL_STUDIO_MAX_STORAGE_CHARS = 700_000;

export function createLocalStudioId(): string {
  try { return crypto.randomUUID(); } catch { return "studio-" + Date.now().toString(36); }
}

export function isSafeLocalStudioPath(path: string): boolean {
  const value = path.trim();
  if (!value || value !== path || value.length > 160 || value.startsWith("/") ||
      value.includes(String.fromCharCode(92)) || value.includes(String.fromCharCode(0))) return false;
  const parts = value.split("/");
  const blocked = parts.some((part) => {
    const lower = part.toLowerCase();
    return lower.startsWith(".env") || ["node_modules", "dist", "secret", "secrets", "__proto__", "prototype", "constructor"].includes(lower);
  });
  return !blocked && parts.every((part) => part && part !== "." && part !== ".." && /^[a-zA-Z0-9._ -]+$/.test(part));
}

export function createStarterLocalStudioProject(name: string, now = Date.now()): LocalStudioProject {
  const starter = [
    "<!doctype html>",
    '<html lang="ar" dir="rtl">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    "  <title>مشروعي الجديد</title>",
    "  <style>body{font-family:Arial,sans-serif;margin:0;padding:3rem;background:#f8fafc;color:#0f172a}main{max-width:720px;margin:auto;padding:2rem;background:white;border-radius:1rem;box-shadow:0 12px 32px #0f172a12}h1{color:#047857}</style>",
    "</head>",
    "<body>",
    "  <main>",
    "    <h1>مرحباً بك في مشروعك الجديد</h1>",
    "    <p>ابدأ تعديل هذا الملف من مساحة العمل.</p>",
    "  </main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
  return {
    id: createLocalStudioId(),
    name: name.trim().slice(0, 60),
    createdAt: now,
    updatedAt: now,
    files: { "index.html": starter },
  };
}

export function readLocalStudioProjects(storage?: Pick<Storage, "getItem">): LocalStudioProject[] {
  try {
    const raw = storage?.getItem(LOCAL_STUDIO_PROJECTS_KEY) ??
      (typeof window !== "undefined" ? window.localStorage.getItem(LOCAL_STUDIO_PROJECTS_KEY) : null);
    if (!raw || raw.length > LOCAL_STUDIO_MAX_STORAGE_CHARS) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LocalStudioProject => {
      if (!item || typeof item !== "object") return false;
      const project = item as Partial<LocalStudioProject>;
      return typeof project.id === "string" && typeof project.name === "string" &&
        typeof project.createdAt === "number" && typeof project.updatedAt === "number" &&
        !!project.files && typeof project.files === "object" && !Array.isArray(project.files) &&
        Object.entries(project.files).length <= LOCAL_STUDIO_MAX_FILES &&
        Object.entries(project.files).every(([path, value]) =>
          isSafeLocalStudioPath(path) && typeof value === "string" && value.length <= LOCAL_STUDIO_MAX_FILE_CHARS
        );
    }).slice(0, LOCAL_STUDIO_MAX_PROJECTS);
  } catch {
    return [];
  }
}

function bounded(projects: LocalStudioProject[]): LocalStudioProject[] | null {
  const value = projects.slice(0, LOCAL_STUDIO_MAX_PROJECTS);
  return JSON.stringify(value).length <= LOCAL_STUDIO_MAX_STORAGE_CHARS ? value : null;
}

export function addLocalStudioProject(projects: LocalStudioProject[], name: string, now = Date.now()): LocalProjectResult {
  const clean = name.trim().slice(0, 60);
  if (!clean) return { ok: false, reason: "invalid_name" };
  if (projects.length >= LOCAL_STUDIO_MAX_PROJECTS) return { ok: false, reason: "size_limit" };
  const project = createStarterLocalStudioProject(clean, now);
  const next = bounded([project, ...projects]);
  return next ? { ok: true, projects: next, project } : { ok: false, reason: "size_limit" };
}

export function renameLocalStudioProject(projects: LocalStudioProject[], projectId: string, name: string): LocalProjectResult {
  const clean = name.trim().slice(0, 60);
  if (!clean) return { ok: false, reason: "invalid_name" };
  if (!projects.some((project) => project.id === projectId)) return { ok: false, reason: "not_found" };
  const next = bounded(projects.map((project) => project.id === projectId ? { ...project, name: clean, updatedAt: Date.now() } : project));
  return next ? { ok: true, projects: next } : { ok: false, reason: "size_limit" };
}

function hasLocalStudioPathCollision(paths: string[]): boolean {
  const sorted = [...paths].sort((a, b) => a.localeCompare(b));
  return sorted.some((path, index) => {
    const next = sorted[index + 1];
    return !!next && next.startsWith(path + "/");
  });
}

export function createLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string, value = ""): LocalProjectResult {
  const cleanPath = path.trim();
  if (!isSafeLocalStudioPath(cleanPath) || typeof value !== "string" || value.length > LOCAL_STUDIO_MAX_FILE_CHARS) {
    return { ok: false, reason: "invalid_path" };
  }
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (Object.prototype.hasOwnProperty.call(project.files, cleanPath)) return { ok: false, reason: "duplicate" };
  if (hasLocalStudioPathCollision([...Object.keys(project.files), cleanPath])) return { ok: false, reason: "invalid_path" };
  if (Object.keys(project.files).length >= LOCAL_STUDIO_MAX_FILES) return { ok: false, reason: "file_limit" };
  const updated = { ...project, files: { ...project.files, [cleanPath]: value }, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function saveLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string, value: string): LocalProjectResult {
  const project = projects.find((item) => item.id === projectId);
  if (!project || !Object.prototype.hasOwnProperty.call(project.files, path)) return { ok: false, reason: "not_found" };
  if (!isSafeLocalStudioPath(path) || typeof value !== "string" || value.length > LOCAL_STUDIO_MAX_FILE_CHARS) {
    return { ok: false, reason: "invalid_path" };
  }
  const updated = { ...project, files: { ...project.files, [path]: value }, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function renameOrMoveLocalStudioFile(projects: LocalStudioProject[], projectId: string, oldPath: string, newPath: string): LocalProjectResult {
  const cleanPath = newPath.trim();
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (!isSafeLocalStudioPath(cleanPath)) return { ok: false, reason: "invalid_path" };
  if (!Object.prototype.hasOwnProperty.call(project.files, oldPath)) return { ok: false, reason: "not_found" };
  if (oldPath !== cleanPath && Object.prototype.hasOwnProperty.call(project.files, cleanPath)) return { ok: false, reason: "duplicate" };
  if (hasLocalStudioPathCollision([...Object.keys(project.files).filter((path) => path !== oldPath), cleanPath])) {
    return { ok: false, reason: "invalid_path" };
  }
  const files = { ...project.files };
  const value = files[oldPath];
  delete files[oldPath];
  files[cleanPath] = value;
  const updated = { ...project, files, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function deleteLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string): LocalProjectResult {
  const project = projects.find((item) => item.id === projectId);
  if (!project || !Object.prototype.hasOwnProperty.call(project.files, path)) return { ok: false, reason: "not_found" };
  const files = { ...project.files };
  delete files[path];
  const updated = { ...project, files, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}


export function duplicateLocalStudioProject(
  projects: LocalStudioProject[],
  projectId: string,
  filesOverride?: Record<string, string>,
  now = Date.now(),
): LocalProjectResult {
  const source = projects.find((project) => project.id === projectId);
  if (!source) return { ok: false, reason: "not_found" };
  if (projects.length >= LOCAL_STUDIO_MAX_PROJECTS) return { ok: false, reason: "size_limit" };
  const files = filesOverride ?? source.files;
  if (Object.entries(files).length > LOCAL_STUDIO_MAX_FILES ||
      !Object.entries(files).every(([path, value]) =>
        isSafeLocalStudioPath(path) && typeof value === "string" && value.length <= LOCAL_STUDIO_MAX_FILE_CHARS
      )) return { ok: false, reason: "invalid_archive" };
  const duplicate: LocalStudioProject = {
    id: createLocalStudioId(),
    name: (source.name + " (نسخة)").slice(0, 60),
    createdAt: now,
    updatedAt: now,
    files: { ...files },
  };
  const next = bounded([duplicate, ...projects]);
  return next ? { ok: true, projects: next, project: duplicate } : { ok: false, reason: "size_limit" };
}

export function deleteLocalStudioProject(projects: LocalStudioProject[], projectId: string): LocalProjectResult {
  if (!projects.some((project) => project.id === projectId)) return { ok: false, reason: "not_found" };
  return { ok: true, projects: projects.filter((project) => project.id !== projectId) };
}

export function exportLocalStudioProject(project: LocalStudioProject, filesOverride?: Record<string, string>): string | null {
  const files = filesOverride ?? project.files;
  if (Object.entries(files).length > LOCAL_STUDIO_MAX_FILES ||
      !Object.entries(files).every(([path, value]) =>
        isSafeLocalStudioPath(path) && typeof value === "string" && value.length <= LOCAL_STUDIO_MAX_FILE_CHARS
      )) return null;
  const archive = {
    format: "mantiqatix.studio-project",
    version: 1,
    exportedAt: Date.now(),
    project: {
      name: project.name.trim().slice(0, 60),
      files,
    },
  };
  const serialized = JSON.stringify(archive, null, 2);
  return serialized.length <= LOCAL_STUDIO_MAX_STORAGE_CHARS ? serialized : null;
}

export function importLocalStudioProject(
  projects: LocalStudioProject[],
  archiveText: string,
  now = Date.now(),
): LocalProjectResult {
  if (projects.length >= LOCAL_STUDIO_MAX_PROJECTS) return { ok: false, reason: "size_limit" };
  if (typeof archiveText !== "string" || archiveText.length > LOCAL_STUDIO_MAX_STORAGE_CHARS) {
    return { ok: false, reason: "invalid_archive" };
  }
  try {
    const parsed: unknown = JSON.parse(archiveText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false, reason: "invalid_archive" };
    const archive = parsed as {
      format?: unknown;
      version?: unknown;
      project?: { name?: unknown; files?: unknown };
    };
    if (archive.format !== "mantiqatix.studio-project" || archive.version !== 1 ||
        !archive.project || typeof archive.project.name !== "string" ||
        !archive.project.files || typeof archive.project.files !== "object" ||
        Array.isArray(archive.project.files)) return { ok: false, reason: "invalid_archive" };

    const name = archive.project.name.trim().slice(0, 60);
    if (!name) return { ok: false, reason: "invalid_archive" };
    const entries = Object.entries(archive.project.files as Record<string, unknown>);
    if (entries.length > LOCAL_STUDIO_MAX_FILES ||
        !entries.every(([path, value]) =>
          isSafeLocalStudioPath(path) && typeof value === "string" && value.length <= LOCAL_STUDIO_MAX_FILE_CHARS
        ) || hasLocalStudioPathCollision(entries.map(([path]) => path))) return { ok: false, reason: "invalid_archive" };

    const project: LocalStudioProject = {
      id: createLocalStudioId(),
      name,
      createdAt: now,
      updatedAt: now,
      files: Object.fromEntries(entries) as Record<string, string>,
    };
    const next = bounded([project, ...projects]);
    return next ? { ok: true, projects: next, project } : { ok: false, reason: "size_limit" };
  } catch {
    return { ok: false, reason: "invalid_archive" };
  }
}


export type LocalStudioTreeNode = {
  name: string;
  path: string;
  filePath?: string;
  children: LocalStudioTreeNode[];
};

/** Builds a deterministic nested tree. A trailing .keep file represents an empty folder and is hidden. */
export function buildLocalStudioProjectTree(files: Record<string, string>): LocalStudioTreeNode[] {
  const roots: LocalStudioTreeNode[] = [];
  for (const filePath of Object.keys(files).sort((a, b) => a.localeCompare(b))) {
    const segments = filePath.split("/");
    const isFolderMarker = segments.length > 1 && segments[segments.length - 1] === ".keep";
    if (isFolderMarker) segments.pop();
    let siblings = roots;
    let currentPath = "";
    for (let index = 0; index < segments.length; index += 1) {
      const name = segments[index];
      currentPath = currentPath ? currentPath + "/" + name : name;
      let node = siblings.find((item) => item.name === name);
      if (!node) {
        node = { name, path: currentPath, children: [] };
        siblings.push(node);
      }
      if (index === segments.length - 1 && !isFolderMarker) node.filePath = filePath;
      siblings = node.children;
    }
  }
  const sortTree = (nodes: LocalStudioTreeNode[]) => {
    nodes.sort((a, b) => {
      const aFolder = !a.filePath || a.children.length > 0;
      const bFolder = !b.filePath || b.children.length > 0;
      if (aFolder !== bFolder) return aFolder ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) sortTree(node.children);
  };
  sortTree(roots);
  return roots;
}

export function filterLocalStudioProjectTree(nodes: LocalStudioTreeNode[], query: string): LocalStudioTreeNode[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return nodes;
  return nodes.flatMap((node) => {
    const matches = node.name.toLowerCase().includes(normalized) ||
      (node.filePath?.toLowerCase().includes(normalized) ?? false);
    const children = filterLocalStudioProjectTree(node.children, normalized);
    return matches || children.length > 0
      ? [{ ...node, children: matches ? node.children : children }]
      : [];
  });
}
