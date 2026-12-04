/**
 * Resolves a public asset path against Vite's configured base URL.
 * This keeps public/ assets working on both root deployments and GitHub Pages
 * project sites such as /mantiqatiX/.
 */
export function publicAssetUrl(path: string): string {
  const cleanPath = path.trim();
  if (!cleanPath) return '';
  if (/^(?:https?:|data:|blob:)/i.test(cleanPath)) return cleanPath;

  const base = import.meta.env?.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = cleanPath.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}
