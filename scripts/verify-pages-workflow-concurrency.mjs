import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/deploy-github-pages.yml", import.meta.url), "utf8");

assert.match(
  workflow,
  /group:\s*\$\{\{\s*github\.event_name\s*==\s*'pull_request'\s*&&\s*format\('github-pages-pr-\{0\}',\s*github\.event\.pull_request\.number\)\s*\|\|\s*'github-pages-production'\s*\}\}/,
  "PR checks must use a PR-number-scoped concurrency group separate from production deployments",
);
assert.match(workflow, /cancel-in-progress:\s*true/, "new runs should supersede only runs in the same group");

console.log("PAGES_CONCURRENCY_ISOLATION=PASS; PR checks are isolated by PR number and production deployment has a separate group");
