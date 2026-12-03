export type ReviewedChangeProposal = {
  summary: string;
  path: string;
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

  if (/<html[\s>]/i.test(stripped)) {
    if (/<head[\s>]/i.test(stripped)) {
      return stripped.replace(/<head([^>]*)>/i, (_match, attrs) => '<head' + attrs + '>' + csp);
    }
    return stripped.replace(/<html([^>]*)>/i, (_match, attrs) => '<html' + attrs + '><head>' + csp + '</head>');
  }
  return '<!doctype html><html><head><meta charset="utf-8">' + csp + '</head><body>' + stripped + '</body></html>';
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
