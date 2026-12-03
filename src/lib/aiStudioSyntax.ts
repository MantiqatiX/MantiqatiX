export type SourceLanguage = "markup" | "script" | "style" | "json" | "plain";

export function inferSourceLanguage(path: string): SourceLanguage {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  if (["html", "htm", "xml", "svg"].includes(extension)) return "markup";
  if (["css", "scss", "less"].includes(extension)) return "style";
  if (extension === "json") return "json";
  if (["js", "jsx", "ts", "tsx", "mjs", "cjs"].includes(extension)) return "script";
  return "plain";
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const SCRIPT_KEYWORDS = new Set([
  "as", "async", "await", "break", "case", "catch", "class", "const", "continue",
  "default", "delete", "do", "else", "export", "extends", "false", "finally",
  "for", "from", "function", "if", "import", "in", "instanceof", "interface",
  "let", "new", "null", "of", "return", "static", "super", "switch", "this",
  "throw", "true", "try", "type", "typeof", "undefined", "var", "void", "while",
  "yield", "public", "private", "protected", "readonly", "implements",
]);

const TOKEN_PATTERN = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|<\/?[A-Za-z][\w:-]*|[A-Za-z_:][\w:.-]*(?=\s*=)|@[\w-]+|#[0-9a-fA-F]{3,8}\b|\b[A-Za-z_$][\w$]*\b|\b\d+(?:\.\d+)?\b/g;

function tokenClass(token: string, language: SourceLanguage): string {
  if (token.startsWith("//") || token.startsWith("/*") || token.startsWith("<!--")) return "text-slate-500 italic";
  if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) return "text-amber-300";
  if (token.startsWith("</") || token.startsWith("<")) return "text-sky-300";
  if (token.startsWith("@")) return "text-fuchsia-300";
  if (token.startsWith("#") && language === "style") return "text-rose-300";
  if (/^\d/.test(token)) return "text-orange-300";
  if (language === "markup" && /^[A-Za-z_:][\w:.-]*$/.test(token)) return "text-emerald-300";
  if (language === "script" && SCRIPT_KEYWORDS.has(token)) return "text-violet-300";
  if (language === "style" && /^[A-Za-z-]+$/.test(token)) return "text-cyan-300";
  return "";
}

/** Returns escaped, syntax-coloured HTML. Source text is never inserted as raw markup. */
export function highlightSourceCode(source: string, path: string): string {
  const language = inferSourceLanguage(path);
  if (language === "plain" || source.length === 0) return escapeHtml(source);
  let output = "";
  let cursor = 0;
  for (const match of source.matchAll(TOKEN_PATTERN)) {
    const token = match[0];
    const index = match.index ?? cursor;
    output += escapeHtml(source.slice(cursor, index));
    const className = tokenClass(token, language);
    output += className
      ? '<span class="' + className + '">' + escapeHtml(token) + "</span>"
      : escapeHtml(token);
    cursor = index + token.length;
  }
  output += escapeHtml(source.slice(cursor));
  return output;
}


export type FormatSourceResult =
  | { ok: true; content: string }
  | { ok: false; reason: "unsupported" | "invalid_json" | "too_large" };

/** Conservative formatter: JSON only. Other languages are left untouched. */
export function formatSourceCode(source: string, path: string): FormatSourceResult {
  if (source.length > 180_000) return { ok: false, reason: "too_large" };
  if (inferSourceLanguage(path) !== "json") return { ok: false, reason: "unsupported" };
  try {
    const parsed: unknown = JSON.parse(source);
    const formatted = JSON.stringify(parsed, null, 2);
    if (typeof formatted !== "string") return { ok: false, reason: "invalid_json" };
    return { ok: true, content: formatted + (source.charCodeAt(source.length - 1) === 10 ? String.fromCharCode(10) : "") };
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
}
