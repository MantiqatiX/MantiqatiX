import test from "node:test";
import assert from "node:assert/strict";
import { formatSourceCode, highlightSourceCode, inferSourceLanguage } from "./aiStudioSyntax";

test("detects common source file languages", () => {
  assert.equal(inferSourceLanguage("index.html"), "markup");
  assert.equal(inferSourceLanguage("src/App.tsx"), "script");
  assert.equal(inferSourceLanguage("styles.css"), "style");
  assert.equal(inferSourceLanguage("package.json"), "json");
  assert.equal(inferSourceLanguage("README.md"), "plain");
});

test("highlights script keywords, strings, comments and numbers", () => {
  const html = highlightSourceCode('const count = 42; // count\nconst name = "MantiqatiX";', "src/App.ts");
  assert.match(html, /text-violet-300/);
  assert.match(html, /text-orange-300/);
  assert.match(html, /text-slate-500 italic/);
  assert.match(html, /text-amber-300/);
});

test("highlights markup tags and attributes without emitting raw source markup", () => {
  const html = highlightSourceCode('<button class="primary">Open</button>', "index.html");
  assert.match(html, /text-sky-300/);
  assert.match(html, /text-emerald-300/);
  assert.match(html, /text-amber-300/);
  assert.doesNotMatch(html, /<button/);
  assert.match(html, /&lt;button/);
});

test("escapes hostile source in every language mode", () => {
  const source = '<img src=x onerror="alert(1)">';
  const highlighted = highlightSourceCode(source, "index.html");
  assert.doesNotMatch(highlighted, /<img/);
  assert.match(highlighted, /&lt;img/);
  assert.match(highlighted, /&quot;alert\(1\)&quot;/);
});

test("plain text remains escaped and readable", () => {
  assert.equal(highlightSourceCode("<hello> & goodbye", "README.md"), "&lt;hello&gt; &amp; goodbye");
});


test("formats valid JSON with stable two-space indentation", () => {
  const result = formatSourceCode('{"name":"MantiqatiX","active":true,"items":[1,2]}', "package.json");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.match(result.content, /\n  "name": "MantiqatiX"/);
    assert.match(result.content, /"items": \[\n    1,/);
  }
});

test("preserves a trailing newline and rejects invalid or unsupported input", () => {
  const formatted = formatSourceCode('{"ok":true}\n', "data.json");
  assert.equal(formatted.ok, true);
  if (formatted.ok) assert.equal(formatted.content.endsWith("\n"), true);
  assert.deepEqual(formatSourceCode("{bad json}", "data.json"), { ok: false, reason: "invalid_json" });
  assert.deepEqual(formatSourceCode("const x=1", "src/App.ts"), { ok: false, reason: "unsupported" });
});


test("conservatively indents HTML-only lines while preserving text-bearing lines", () => {
  const source = [
    "<html>",
    "<body>",
    "<main>",
    "    <p>Hello world</p>",
    "<img src=x>",
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\\n");
  const result = formatSourceCode(source, "index.html");
  assert.equal(result.ok, true);
  if (result.ok) {
    const lines = result.content.split("\\n");
    assert.deepEqual(lines.slice(0, 8), [
      "<html>",
      "  <body>",
      "    <main>",
      "    <p>Hello world</p>",
      "      <img src=x>",
      "    </main>",
      "  </body>",
      "</html>",
    ]);
    assert.equal(result.content.endsWith("\\n"), true);
  }
});

test("preserves CRLF line endings when formatting HTML", () => {
  const source = "<html>\\r\\n<body>\\r\\n</body>\\r\\n</html>";
  const result = formatSourceCode(source, "index.htm");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.content, "<html>\\r\\n  <body>\\r\\n  </body>\\r\\n</html>");
    assert.doesNotMatch(result.content.replace(/\\r\\n/g, ""), /\\n/);
  }
});

test("rejects malformed nesting and whitespace-sensitive HTML elements", () => {
  assert.deepEqual(formatSourceCode("<div>\\n</span>", "page.html"), { ok: false, reason: "invalid_html" });
  for (const tag of ["script", "style", "pre", "textarea"]) {
    const source = "<html><body><" + tag + ">content</" + tag + "></body></html>";
    assert.deepEqual(formatSourceCode(source, "page.html"), { ok: false, reason: "unsupported" }, tag);
  }
});

test("rejects oversized HTML without attempting a rewrite", () => {
  assert.deepEqual(formatSourceCode(" ".repeat(180001), "large.html"), { ok: false, reason: "too_large" });
});
