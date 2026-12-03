export type LocalStudioProject = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  files: Record<string, string>;
};

export type LocalProjectResult =
  | { ok: true; projects: LocalStudioProject[]; project?: LocalStudioProject }
  | { ok: false; reason: "invalid_name" | "invalid_path" | "duplicate" | "not_found" | "file_limit" | "size_limit" };

export const LOCAL_STUDIO_PROJECTS_KEY = "mantiqatix:ai-studio:projects:v1";
export const LOCAL_STUDIO_MAX_PROJECTS = 12;
export const LOCAL_STUDIO_MAX_FILES = 100;
export const LOCAL_STUDIO_MAX_FILE_CHARS = 180_000;
export const LOCAL_STUDIO_MAX_STORAGE_CHARS = 700_000;

export function createLocalStudioId(): string {
  try { return crypto.randomUUID(); } catch { return "studio-" + Date.now().toString(36); }
}

export function isSafeLocalStudioPath(path: string): boolean {
  const value = path.trim().replace(/\\\\/g, "/");
  if (!value || value.length > 160 || value.startsWith("/") || value.includes("\\0")) return false;
  const parts = value.split("/");
  const blocked = parts.some((part) => {
    const lower = part.toLowerCase();
    return lower.startsWith(".env") || ["node_modules", "dist", "secret", "secrets"].includes(lower);
  });
  return !blocked && parts.every((part) => part && part !== "." && part !== ".." && /^[a-zA-Z0-9._ -]+$/.test(part));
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
        Object.entries(project.files).every(([path, content]) =>
          isSafeLocalStudioPath(path) && typeof content === "string" && content.length <= LOCAL_STUDIO_MAX_FILE_CHARS
        );
    }).slice(0, LOCAL_STUDIO_MAX_PROJECTS);
  } catch {
    return [];
  }
}

function bounded(projects: LocalStudioProject[]): LocalStudioProject[] | null {
  const value = projects.slice(0, LOCAL_STUDIO_MAX_PROJECTS);
  const serialized = JSON.stringify(value);
  return serialized.length <= LOCAL_STUDIO_MAX_STORAGE_CHARS ? value : null;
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

export function createLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string, content = ""): LocalProjectResult {
  const cleanPath = path.trim().replace(/\\/g, "/");
  if (!isSafeLocalStudioPath(cleanPath) || typeof content !== "string" || content.length > LOCAL_STUDIO_MAX_FILE_CHARS) {
    return { ok: false, reason: "invalid_path" };
  }
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (Object.prototype.hasOwnProperty.call(project.files, cleanPath)) return { ok: false, reason: "duplicate" };
  if (Object.keys(project.files).length >= LOCAL_STUDIO_MAX_FILES) return { ok: false, reason: "file_limit" };
  const updated = { ...project, files: { ...project.files, [cleanPath]: content }, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function saveLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string, content: string): LocalProjectResult {
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (!isSafeLocalStudioPath(path) || typeof content !== "string" || content.length > LOCAL_STUDIO_MAX_FILE_CHARS) {
    return { ok: false, reason: "invalid_path" };
  }
  if (!Object.prototype.hasOwnProperty.call(project.files, path)) return { ok: false, reason: "not_found" };
  const updated = { ...project, files: { ...project.files, [path]: content }, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function renameOrMoveLocalStudioFile(projects: LocalStudioProject[], projectId: string, oldPath: string, newPath: string): LocalProjectResult {
  const cleanPath = newPath.trim().replace(/\\/g, "/");
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (!isSafeLocalStudioPath(cleanPath)) return { ok: false, reason: "invalid_path" };
  if (!Object.prototype.hasOwnProperty.call(project.files, oldPath)) return { ok: false, reason: "not_found" };
  if (oldPath !== cleanPath && Object.prototype.hasOwnProperty.call(project.files, cleanPath)) return { ok: false, reason: "duplicate" };
  const files = { ...project.files };
  const content = files[oldPath];
  delete files[oldPath];
  files[cleanPath] = content;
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
}export function createStarterLocalStudioProject(name: string, now = Date.now()): LocalStudioProject {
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
  ].join("\\n");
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
        Object.entries(project.files).every(([path, content]) =>
          isSafeLocalStudioPath(path) && typeof content === "string" && content.length <= LOCAL_STUDIO_MAX_FILE_CHARS
        );
    }).slice(0, LOCAL_STUDIO_MAX_PROJECTS);
  } catch {
    return [];
  }
}

function bounded(projects: LocalStudioProject[]): LocalStudioProject[] | null {
  const value = projects.slice(0, LOCAL_STUDIO_MAX_PROJECTS);
  const serialized = JSON.stringify(value);
  return serialized.length <= LOCAL_STUDIO_MAX_STORAGE_CHARS ? value : null;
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

export function createLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string, content = ""): LocalProjectResult {
  const cleanPath = path.trim().replace(/\\/g, "/");
  if (!isSafeLocalStudioPath(cleanPath) || typeof content !== "string" || content.length > LOCAL_STUDIO_MAX_FILE_CHARS) {
    return { ok: false, reason: "invalid_path" };
  }
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (Object.prototype.hasOwnProperty.call(project.files, cleanPath)) return { ok: false, reason: "duplicate" };
  if (Object.keys(project.files).length >= LOCAL_STUDIO_MAX_FILES) return { ok: false, reason: "file_limit" };
  const updated = { ...project, files: { ...project.files, [cleanPath]: content }, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function saveLocalStudioFile(projects: LocalStudioProject[], projectId: string, path: string, content: string): LocalProjectResult {
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (!isSafeLocalStudioPath(path) || typeof content !== "string" || content.length > LOCAL_STUDIO_MAX_FILE_CHARS) {
    return { ok: false, reason: "invalid_path" };
  }
  if (!Object.prototype.hasOwnProperty.call(project.files, path)) return { ok: false, reason: "not_found" };
  const updated = { ...project, files: { ...project.files, [path]: content }, updatedAt: Date.now() };
  const next = bounded(projects.map((item) => item.id === projectId ? updated : item));
  return next ? { ok: true, projects: next, project: updated } : { ok: false, reason: "size_limit" };
}

export function renameOrMoveLocalStudioFile(projects: LocalStudioProject[], projectId: string, oldPath: string, newPath: string): LocalProjectResult {
  const cleanPath = newPath.trim().replace(/\\/g, "/");
  const project = projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, reason: "not_found" };
  if (!isSafeLocalStudioPath(cleanPath)) return { ok: false, reason: "invalid_path" };
  if (!Object.prototype.hasOwnProperty.call(project.files, oldPath)) return { ok: false, reason: "not_found" };
  if (oldPath !== cleanPath && Object.prototype.hasOwnProperty.call(project.files, cleanPath)) return { ok: false, reason: "duplicate" };
  const files = { ...project.files };
  const content = files[oldPath];
  delete files[oldPath];
  files[cleanPath] = content;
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
