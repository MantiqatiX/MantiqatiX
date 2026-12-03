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
  | { ok: false; reason: "unsupported" | "invalid_json" | "invalid_html" | "too_large" };

const HTML_VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
  "param", "source", "track", "wbr",
]);

function formatConservativeHtml(source: string): FormatSourceResult {
  // Reformatting inline code or whitespace-sensitive elements can change runtime behavior.
  if (/<\/?(?:script|style|pre|textarea)\b/i.test(source)) {
    return { ok: false, reason: "unsupported" };
  }

  const stack: string[] = [];
  const tagPattern = /<!--[\s\S]*?-->|<\/?([a-z][\w:-]*)\b[^>]*>/gi;
  for (const match of source.matchAll(tagPattern)) {
    const token = match[0];
    if (token.startsWith("<!--")) continue;
    const name = (match[1] ?? "").toLowerCase();
    if (!name) continue;
    if (/^<\//.test(token)) {
      if (stack[stack.length - 1] !== name) return { ok: false, reason: "invalid_html" };
      stack.pop();
    } else if (!/\/\s*>$/.test(token) && !HTML_VOID_TAGS.has(name)) {
      stack.push(name);
    }
  }
  if (stack.length > 0) return { ok: false, reason: "invalid_html" };

  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(/\r?\n/);
  const onlyMarkup = /^(?:(?:<!doctype\b[^>]*>|<!--.*?-->|<\/?[a-z][\w:-]*\b[^>]*>)\s*)+$/i;
  const lineTags = /<!--.*?-->|<\/?([a-z][\w:-]*)\b[^>]*>/gi;
  let depth = 0;
  const formatted = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    const tags = [...trimmed.matchAll(lineTags)];
    const markupOnly = onlyMarkup.test(trimmed);
    let leadingClosings = 0;
    for (const tag of tags) {
      const token = tag[0];
      if (token.startsWith("<!--")) continue;
      if (/^<\//.test(token)) leadingClosings += 1;
      else break;
    }
    const indentation = markupOnly ? "  ".repeat(Math.max(0, depth - leadingClosings)) : "";
    for (const tag of tags) {
      const token = tag[0];
      if (token.startsWith("<!--")) continue;
      const name = (tag[1] ?? "").toLowerCase();
      if (!name) continue;
      if (/^<\//.test(token)) depth = Math.max(0, depth - 1);
      else if (!/\/\s*>$/.test(token) && !HTML_VOID_TAGS.has(name)) depth += 1;
    }
    return markupOnly ? indentation + trimmed : line;
  });

  return { ok: true, content: formatted.join(newline) };
}

/**
 * Conservative formatter: JSON and structurally simple HTML only.
 * HTML formatting changes indentation only on tag-only lines; text-bearing
 * lines remain byte-for-byte unchanged. Script/style/pre/textarea documents
 * and malformed tag nesting are rejected rather than rewritten.
 */
export function formatSourceCode(source: string, path: string): FormatSourceResult {
  if (source.length > 180_000) return { ok: false, reason: "too_large" };
  if (inferSourceLanguage(path) === "json") {
    try {
      const parsed: unknown = JSON.parse(source);
      const formatted = JSON.stringify(parsed, null, 2);
      if (typeof formatted !== "string") return { ok: false, reason: "invalid_json" };
      return { ok: true, content: formatted + (source.charCodeAt(source.length - 1) === 10 ? String.fromCharCode(10) : "") };
    } catch {
      return { ok: false, reason: "invalid_json" };
    }
  }
  if (/\.html?$/i.test(path)) return formatConservativeHtml(source);
  return { ok: false, reason: "unsupported" };
}
