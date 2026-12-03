import { createPreviewRuntimeBridge } from './aiStudioDiagnostics';

export type ReviewedChangeProposal = {
  summary: string;
  path: string;
  before?: string;
  content: string;
};

export type ProposalApprovalResult =
  | { ok: true; content: string }
  | { ok: false; reason: "wrong_file" | "invalid_content" | "empty_content" | "stale_draft" };

export function canRunHtmlPreview(path: string, source: string): boolean {
  return /\.html?$/i.test(path) && source.length > 0 && source.length <= 180_000;
}

/**
 * Builds a self-contained document for an opaque-origin iframe sandbox.
 * Inline HTML/CSS/JS may run, but remote scripts, network connections, forms,
 * frames, plugins and access to the parent origin are blocked by CSP/sandbox.
 */
export function buildSandboxPreviewDocument(source: string): string {
  const csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">";
  const stripped = source
    .replace(
      /<script\b(?=[^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script\s*>/gi,
      '<!-- External scripts disabled in the isolated preview -->',
    )
    .replace(
      /<script\b(?=[^>]*\bsrc\s*=)[^>]*\/?>/gi,
      '<!-- External scripts disabled in the isolated preview -->',
    );

  const runtimeBridge = createPreviewRuntimeBridge();
  if (/<html[\s>]/i.test(stripped)) {
    let document = /<head[\s>]/i.test(stripped)
      ? stripped.replace(/<head([^>]*)>/i, (_match, attrs) => '<head' + attrs + '>' + csp)
      : stripped.replace(/<html([^>]*)>/i, (_match, attrs) => '<html' + attrs + '><head>' + csp + '</head>');
    if (/<body[\s>]/i.test(document)) {
      const bodyClosings = [...document.matchAll(/<\/body\s*>/gi)];
      const lastBodyClosing = bodyClosings[bodyClosings.length - 1];
      if (lastBodyClosing?.index !== undefined) {
        document = document.slice(0, lastBodyClosing.index) + runtimeBridge + document.slice(lastBodyClosing.index);
      } else {
        document += runtimeBridge;
      }
    } else if (/<\/html\s*>/i.test(document)) {
      const htmlClosings = [...document.matchAll(/<\/html\s*>/gi)];
      const lastHtmlClosing = htmlClosings[htmlClosings.length - 1];
      if (lastHtmlClosing?.index !== undefined) {
        document = document.slice(0, lastHtmlClosing.index) + '<body>' + runtimeBridge + '</body>' + document.slice(lastHtmlClosing.index);
      }
    } else {
      document += runtimeBridge;
    }
    return document;
  }
  return '<!doctype html><html><head><meta charset="utf-8">' + csp + '</head><body>' + runtimeBridge + stripped + '</body></html>';
}

export function approveLocalChangeProposal(
  currentFilePath: string,
  proposal: ReviewedChangeProposal,
  currentDraft?: string,
): ProposalApprovalResult {
  if (!proposal || proposal.path !== currentFilePath) return { ok: false, reason: "wrong_file" };
  if (currentDraft !== undefined && currentDraft !== proposal.before) return { ok: false, reason: "stale_draft" };
  if (typeof proposal.content !== "string" || proposal.content.length > 180_000) {
    return { ok: false, reason: "invalid_content" };
  }
  if (!proposal.content.trim()) return { ok: false, reason: "empty_content" };
  return { ok: true, content: proposal.content };
}

export type UnifiedPatchResult =
  | { ok: true; patch: string }
  | { ok: false; reason: "diff_too_large" };

type DiffLine = {
  kind: "context" | "add" | "remove";
  text: string;
};

export function buildUnifiedPatch(
  path: string,
  original: string,
  draft: string,
  contextLines = 3,
): UnifiedPatchResult {
  const toLines = (value: string) => {
    const lines = value.split("\n");
    if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
    return lines;
  };
  const oldLines = toLines(original);
  const newLines = toLines(draft);
  if (oldLines.length * newLines.length > 4_000_000) {
    return { ok: false, reason: "diff_too_large" };
  }

  const rows = Array.from(
    { length: oldLines.length + 1 },
    () => new Uint32Array(newLines.length + 1),
  );
  for (let i = oldLines.length - 1; i >= 0; i -= 1) {
    for (let j = newLines.length - 1; j >= 0; j -= 1) {
      rows[i][j] = oldLines[i] === newLines[j]
        ? rows[i + 1][j + 1] + 1
        : Math.max(rows[i + 1][j], rows[i][j + 1]);
    }
  }

  const operations: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      operations.push({ kind: "context", text: oldLines[i] });
      i += 1;
      j += 1;
    } else if (
      j < newLines.length &&
      (i >= oldLines.length || rows[i][j + 1] >= rows[i + 1][j])
    ) {
      operations.push({ kind: "add", text: newLines[j] });
      j += 1;
    } else {
      operations.push({ kind: "remove", text: oldLines[i] });
      i += 1;
    }
  }

  const changed = operations
    .map((line, index) => line.kind === "context" ? -1 : index)
    .filter((index) => index >= 0);
  if (changed.length === 0) return { ok: true, patch: "" };

  const ranges: Array<{ start: number; end: number }> = [];
  for (const index of changed) {
    const start = Math.max(0, index - contextLines);
    const end = Math.min(operations.length - 1, index + contextLines);
    const last = ranges[ranges.length - 1];
    if (last && start <= last.end + 1) last.end = Math.max(last.end, end);
    else ranges.push({ start, end });
  }

  const hunks = ranges.map(({ start, end }) => {
    const before = operations.slice(0, start);
    const section = operations.slice(start, end + 1);
    const oldStart = before.filter((line) => line.kind !== "add").length + 1;
    const newStart = before.filter((line) => line.kind !== "remove").length + 1;
    const oldCount = section.filter((line) => line.kind !== "add").length;
    const newCount = section.filter((line) => line.kind !== "remove").length;
    const header = "@@ -" + oldStart + "," + oldCount + " +" + newStart + "," + newCount + " @@";
    const body = section.map((line) => {
      const prefix = line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " ";
      return prefix + line.text;
    });
    return [header, ...body].join("\n");
  });

  return {
    ok: true,
    patch: ["--- a/" + path, "+++ b/" + path, ...hunks].join("\n") + "\n",
  };
}
