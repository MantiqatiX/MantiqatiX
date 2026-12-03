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
  const value = path.trim();
  if (!value || value.length > 160 || value.startsWith("/") ||
      value.includes(String.fromCharCode(92)) || value.includes(String.fromCharCode(0))) return false;
  const parts = value.split("/");
  const blocked = parts.some((part) => {
    const lower = part.toLowerCase();
    return lower.startsWith(".env") || ["node_modules", "dist", "secret", "secrets"].includes(lower);
  });
  return !blocked && parts.every((part) => part && part !== "." && part !== ".." && /^[a-zA-Z0-9._ -]+$/.test(part));
}

