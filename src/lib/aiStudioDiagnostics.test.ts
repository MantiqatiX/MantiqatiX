import test from "node:test";
import assert from "node:assert/strict";
import { analyzeWorkspaceSource, canFormatJson, createPreviewRuntimeBridge, formatJsonSource } from "./aiStudioDiagnostics";

test("formats valid JSON with stable two-space indentation", () => {
  assert.equal(canFormatJson("package.json"), true);
  const result = formatJsonSource("package.json", '{"name":"MantiqatiX","scripts":{"build":"vite build"}}');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.match(result.formatted, /\n  "scripts":/);
    assert.match(result.formatted, /\n    "build": "vite build"/);
    assert.ok(result.formatted.endsWith("\n"));
  }
});

test("invalid JSON returns a line and column diagnostic without changing source", () => {
  const source = '{\n  "name": "MantiqatiX",\n  }';
  const result = formatJsonSource("package.json", source);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.diagnostic.severity, "error");
    assert.equal(result.diagnostic.source, "static");
    assert.ok(result.diagnostic.line >= 1);
    assert.ok(result.diagnostic.column >= 1);
  }
});

test("HTML checker reports unclosed and unmatched tags with source locations", () => {
  const diagnostics = analyzeWorkspaceSource("index.html", "<html>\n<body>\n<div></body>\n</html>");
  assert.ok(diagnostics.some((item) => item.message.includes("<div>") && item.line === 3));
  assert.ok(diagnostics.every((item) => item.line >= 1 && item.column >= 1));
});

test("HTML checker ignores comments and complete inline script/style contents", () => {
  const source = [
    "<html><body>",
    "<!-- <button>commented</button> -->",
    "<script>const sample = '<broken>'; if (a < b) run();</script>",
    "<style>.card::before { content: '<tag>'; }</style>",
    "<main>OK</main>",
    "</body></html>",
  ].join("\n");
  assert.deepEqual(analyzeWorkspaceSource("index.html", source), []);
});

test("non-JSON and non-HTML source stays outside the limited static checker", () => {
  assert.deepEqual(analyzeWorkspaceSource("src/App.tsx", "const x = ( ;"), []);
  assert.equal(canFormatJson("src/App.tsx"), false);
});

test("preview bridge reports runtime exceptions without granting same-origin access", () => {
  const bridge = createPreviewRuntimeBridge();
  assert.match(bridge, /parent\.postMessage/);
  assert.match(bridge, /runtime-error/);
  assert.match(bridge, /unhandledrejection/);
  assert.doesNotMatch(bridge, /allow-same-origin|eval\(/);
});
