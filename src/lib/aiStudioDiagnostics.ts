export type StudioDiagnostic = {
  severity: "error" | "warning";
  message: string;
  line: number;
  column: number;
  source: "static" | "runtime";
};

export type FormatJsonResult =
  | { ok: true; formatted: string }
  | { ok: false; diagnostic: StudioDiagnostic };

function locate(source: string, index: number): { line: number; column: number } {
  const before = source.slice(0, Math.max(0, index));
  const lines = before.split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

function positionFromJsonError(message: string): number {
  const match = message.match(/position\s+(\d+)/i);
  return match ? Number(match[1]) : 0;
}

export function canFormatJson(path: string): boolean {
  return path.toLowerCase().endsWith(".json");
}

export function formatJsonSource(path: string, source: string): FormatJsonResult {
  if (!canFormatJson(path)) {
    return {
      ok: false,
      diagnostic: { severity: "warning", message: "التنسيق الآمن متاح حالياً لملفات JSON فقط.", line: 1, column: 1, source: "static" },
    };
  }
  try {
    return { ok: true, formatted: JSON.stringify(JSON.parse(source), null, 2) + "\n" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "JSON غير صالح.";
    const position = positionFromJsonError(message);
    return {
      ok: false,
      diagnostic: {
        severity: "error",
        message: "JSON غير صالح: " + message.slice(0, 180),
        ...locate(source, position),
        source: "static",
      },
    };
  }
}

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
  "param", "source", "track", "wbr",
]);

function blankPreservingLines(value: string): string {
  return value.replace(/[^\n]/g, " ");
}

export function analyzeWorkspaceSource(path: string, source: string): StudioDiagnostic[] {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "json") {
    const result = formatJsonSource(path, source);
    return result.ok ? [] : [result.diagnostic];
  }
  if (!["html", "htm"].includes(extension)) return [];

  const sanitized = source
    .replace(/<!--[\s\S]*?-->/g, blankPreservingLines)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, blankPreservingLines);
  const stack: Array<{ name: string; index: number }> = [];
  const diagnostics: StudioDiagnostic[] = [];
  const tagPattern = /<\/?([a-z][\w:-]*)\b[^>]*>/gi;
  for (const match of sanitized.matchAll(tagPattern)) {
    if (diagnostics.length >= 30) break;
    const token = match[0];
    const name = match[1].toLowerCase();
    const index = match.index ?? 0;
    const closing = /^<\//.test(token);
    const selfClosing = /\/\s*>$/.test(token);
    if (!closing) {
      if (!selfClosing && !VOID_TAGS.has(name)) stack.push({ name, index });
      continue;
    }
    const openIndex = stack.map((entry) => entry.name).lastIndexOf(name);
    if (openIndex < 0) {
      diagnostics.push({
        severity: "error",
        message: "وسم إغلاق بدون وسم فتح مطابق: </" + name + ">",
        ...locate(source, index),
        source: "static",
      });
      continue;
    }
    for (let cursor = stack.length - 1; cursor > openIndex; cursor -= 1) {
      const unclosed = stack[cursor];
      diagnostics.push({
        severity: "warning",
        message: "الوسم <" + unclosed.name + "> لم يُغلق قبل </" + name + ">.",
        ...locate(source, unclosed.index),
        source: "static",
      });
      if (diagnostics.length >= 30) break;
    }
    stack.splice(openIndex);
  }
  for (const unclosed of stack.slice(-30)) {
    diagnostics.push({
      severity: "warning",
      message: "الوسم <" + unclosed.name + "> غير مغلق.",
      ...locate(source, unclosed.index),
      source: "static",
    });
    if (diagnostics.length >= 30) break;
  }
  return diagnostics.slice(0, 30);
}

export function createPreviewRuntimeBridge(): string {
  return '<script>(function(){' +
    'function report(message,line,column){try{parent.postMessage({source:"mantiqatix-preview",kind:"runtime-error",message:String(message||"Runtime error").slice(0,500),line:Number(line||0),column:Number(column||0)},"*")}catch(_){}}' +
    'window.addEventListener("error",function(event){report(event.message,event.lineno,event.colno)});' +
    'window.addEventListener("unhandledrejection",function(event){var reason=event.reason;report(reason&&reason.message?reason.message:reason,0,0)});' +
    '})();</script>';
}
