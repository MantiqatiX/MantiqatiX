import test from "node:test";
import assert from "node:assert/strict";
import {
  approveLocalChangeProposal,
  buildSandboxPreviewDocument,
  buildUnifiedPatch,
  canRunHtmlPreview,
} from "./aiStudioWorkspaceEngine";

test("only bounded HTML files can be launched in the isolated preview", () => {
  assert.equal(canRunHtmlPreview("index.html", "<h1>Hi</h1>"), true);
  assert.equal(canRunHtmlPreview("src/App.tsx", "export default function App() {}"), false);
  assert.equal(canRunHtmlPreview("preview.html", "x".repeat(180001)), false);
  assert.equal(canRunHtmlPreview("preview.html", ""), false);
});

test("sandbox preview injects a restrictive CSP and removes external scripts", () => {
  const html = '<!doctype html><html><head><title>Test</title></head><body><h1>Live</h1><script src="https://evil.example/a.js">run()</script><script>window.ready=true</script></body></html>';
  const preview = buildSandboxPreviewDocument(html);
  assert.match(preview, /Content-Security-Policy/);
  assert.match(preview, /connect-src 'none'/);
  assert.match(preview, /script-src 'unsafe-inline'/);
  assert.doesNotMatch(preview, /https:/);
  assert.match(preview, /window\.ready=true/);
  assert.match(preview, /External scripts disabled in the isolated preview/);
});

test("sandbox preview wraps fragments in a complete document", () => {
  const preview = buildSandboxPreviewDocument("<h1>Hello</h1>");
  assert.match(preview, /^<!doctype html>/i);
  assert.match(preview, /<body><h1>Hello<\/h1><\/body>/);
});

test("sandbox preview reports runtime errors through a token-bound parent message", () => {
  const token = "diagnostic-test-token";
  const source = '<html><head><script>throw new Error("boom")</script></head><body></body></html>';
  const preview = buildSandboxPreviewDocument(source, token);
  assert.match(preview, /mantiqatix:preview-diagnostic/);
  assert.match(preview, /diagnostic-test-token/);
  assert.match(preview, /unhandledrejection/);
  assert.match(preview, /parent\.postMessage/);
  assert.ok(preview.indexOf("mantiqatix:preview-diagnostic") < preview.indexOf('throw new Error("boom")'));
  assert.doesNotMatch(buildSandboxPreviewDocument(source), /mantiqatix:preview-diagnostic/);
});


test("change proposals apply only to the exact active file and bounded content", () => {
  const valid = approveLocalChangeProposal("src/App.tsx", {
    summary: "Update title",
    path: "src/App.tsx",
    content: "export default function App() { return <h1>Updated</h1>; }",
  });
  assert.deepEqual(valid, { ok: true, content: "export default function App() { return <h1>Updated</h1>; }" });

  assert.deepEqual(
    approveLocalChangeProposal("src/App.tsx", { summary: "wrong", path: "src/Other.tsx", content: "x" }),
    { ok: false, reason: "wrong_file" },
  );
  assert.deepEqual(
    approveLocalChangeProposal("src/App.tsx", { summary: "empty", path: "src/App.tsx", content: "  " }),
    { ok: false, reason: "empty_content" },
  );
  assert.deepEqual(
    approveLocalChangeProposal("src/App.tsx", { summary: "too large", path: "src/App.tsx", content: "x".repeat(180001) }),
    { ok: false, reason: "invalid_content" },
  );

  const staleProposal = {
    summary: "Update title",
    path: "src/App.tsx",
    before: "const title = 'Old';",
    content: "const title = 'New';",
  };
  assert.deepEqual(
    approveLocalChangeProposal("src/App.tsx", staleProposal, "const title = 'Changed elsewhere';"),
    { ok: false, reason: "stale_draft" },
  );
  assert.deepEqual(
    approveLocalChangeProposal("src/App.tsx", staleProposal, "const title = 'Old';"),
    { ok: true, content: "const title = 'New';" },
  );
});


test("builds a unified patch with correct old/new line content", () => {
  const newline = String.fromCharCode(10);
  const original = "const title = 'Old';" + newline + "return <h1>{title}</h1>;" + newline;
  const draft = "const title = 'New';" + newline + "return <h1>{title}</h1>;" + newline;
  const result = buildUnifiedPatch("src/App.tsx", original, draft);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.ok(result.patch.startsWith("--- a/src/App.tsx" + newline + "+++ b/src/App.tsx"));
  assert.ok(result.patch.includes("-const title = 'Old';"));
  assert.ok(result.patch.includes("+const title = 'New';"));
  assert.ok(result.patch.includes(" return <h1>{title}</h1>;"));
});

test("returns an empty patch when there are no differences", () => {
  const newline = String.fromCharCode(10);
  assert.deepEqual(buildUnifiedPatch("src/App.tsx", "same" + newline, "same" + newline), { ok: true, patch: "" });
});

test("rejects very large diff matrices instead of exhausting browser memory", () => {
  const large = Array(2001).fill("x").join(String.fromCharCode(10));
  assert.deepEqual(buildUnifiedPatch("large.txt", large, large), { ok: false, reason: "diff_too_large" });
});
