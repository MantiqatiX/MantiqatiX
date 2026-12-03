import test from "node:test";
import assert from "node:assert/strict";
import {
  addLocalStudioProject,
  deleteLocalStudioProject,
  duplicateLocalStudioProject,
  exportLocalStudioProject,
  importLocalStudioProject,
  createLocalStudioFile,
  deleteLocalStudioFile,
  isSafeLocalStudioPath,
  readLocalStudioProjects,
  renameLocalStudioProject,
  renameOrMoveLocalStudioFile,
  saveLocalStudioFile,
  LOCAL_STUDIO_PROJECTS_KEY,
  buildLocalStudioProjectTree,
  filterLocalStudioProjectTree,
} from "./aiStudioLocalProjects";

test("creates a local project with an Arabic HTML starter file", () => {
  const result = addLocalStudioProject([], "مشروعي", 100);
  assert.equal(result.ok, true);
  if (!result.ok || !result.project) return;
  assert.equal(result.project.name, "مشروعي");
  assert.match(result.project.files["index.html"], /<!doctype html>/);
  assert.match(result.project.files["index.html"], /dir="rtl"/);
});

test("rejects unsafe paths and duplicate files", () => {
  assert.equal(isSafeLocalStudioPath("src/App.tsx"), true);
  for (const path of ["../secret.txt", "/root.txt", ".env", "src/.env.local", "node_modules/pkg.js", "__proto__/payload.txt", "constructor/file.js", "src/prototype/file.js", " src/padded.tsx", "src/padded.tsx ", "src\\\u0000bad"]) {
    assert.equal(isSafeLocalStudioPath(path), false, path);
  }
  const created = addLocalStudioProject([], "Test");
  if (!created.ok || !created.project) return;
  assert.deepEqual(createLocalStudioFile(created.projects, created.project.id, "index.html"), { ok: false, reason: "duplicate" });
});

test("creates, saves, renames, moves and deletes project files", () => {
  const created = addLocalStudioProject([], "Test");
  assert.equal(created.ok, true);
  if (!created.ok || !created.project) return;
  const projectId = created.project.id;
  const added = createLocalStudioFile(created.projects, projectId, "src/app.tsx", "export const app = true;");
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const saved = saveLocalStudioFile(added.projects, projectId, "src/app.tsx", "export const app = false;");
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const moved = renameOrMoveLocalStudioFile(saved.projects, projectId, "src/app.tsx", "src/components/App.tsx");
  assert.equal(moved.ok, true);
  if (!moved.ok) return;
  assert.equal(moved.project?.files["src/components/App.tsx"], "export const app = false;");
  const deleted = deleteLocalStudioFile(moved.projects, projectId, "src/components/App.tsx");
  assert.equal(deleted.ok, true);
  if (deleted.ok) assert.equal(deleted.project?.files["src/components/App.tsx"], undefined);
});

test("renames a project and rejects empty names", () => {
  const created = addLocalStudioProject([], "Before");
  if (!created.ok || !created.project) return;
  assert.deepEqual(renameLocalStudioProject(created.projects, created.project.id, "  "), { ok: false, reason: "invalid_name" });
  const renamed = renameLocalStudioProject(created.projects, created.project.id, "After");
  assert.equal(renamed.ok, true);
  if (renamed.ok) assert.equal(renamed.projects[0].name, "After");
});

test("reads only bounded valid local project records", () => {
  const valid = addLocalStudioProject([], "Persisted");
  if (!valid.ok) return;
  const storage = { getItem: (key: string) => key === LOCAL_STUDIO_PROJECTS_KEY ? JSON.stringify(valid.projects) : null };
  assert.equal(readLocalStudioProjects(storage).length, 1);
  const invalidStorage = { getItem: () => JSON.stringify([{ id: "x", name: "bad", createdAt: 1, updatedAt: 1, files: { "../escape": "x" } }]) };
  assert.equal(readLocalStudioProjects(invalidStorage).length, 0);
});


test("duplicates a project with an isolated id and optional unsaved file overrides", () => {
  const created = addLocalStudioProject([], "Store");
  if (!created.ok || !created.project) return;
  const source = created.project;
  const duplicate = duplicateLocalStudioProject(created.projects, source.id, {
    ...source.files,
    "src/App.tsx": "const changed = true;",
  }, 200);
  assert.equal(duplicate.ok, true);
  if (!duplicate.ok || !duplicate.project) return;
  assert.notEqual(duplicate.project.id, source.id);
  assert.equal(duplicate.project.name, "Store (نسخة)");
  assert.equal(duplicate.project.createdAt, 200);
  assert.equal(duplicate.project.files["src/App.tsx"], "const changed = true;");
  assert.equal(source.files["src/App.tsx"], undefined);
});

test("exports and imports a local project archive without preserving its internal id", () => {
  const created = addLocalStudioProject([], "Export me");
  if (!created.ok || !created.project) return;
  const archive = exportLocalStudioProject(created.project);
  assert.ok(archive);
  if (!archive) return;
  const imported = importLocalStudioProject([], archive, 300);
  assert.equal(imported.ok, true);
  if (!imported.ok || !imported.project) return;
  assert.notEqual(imported.project.id, created.project.id);
  assert.equal(imported.project.name, "Export me");
  assert.equal(imported.project.createdAt, 300);
  assert.deepEqual(imported.project.files, created.project.files);
});

test("rejects invalid archives and unsafe imported file paths", () => {
  assert.deepEqual(importLocalStudioProject([], "{bad"), { ok: false, reason: "invalid_archive" });
  const unsafe = JSON.stringify({
    format: "mantiqatix.studio-project",
    version: 1,
    project: { name: "Unsafe", files: { "../escape.txt": "x" } },
  });
  assert.deepEqual(importLocalStudioProject([], unsafe), { ok: false, reason: "invalid_archive" });
  const wrongVersion = JSON.stringify({
    format: "mantiqatix.studio-project",
    version: 2,
    project: { name: "Future", files: { "index.html": "<p>x</p>" } },
  });
  assert.deepEqual(importLocalStudioProject([], wrongVersion), { ok: false, reason: "invalid_archive" });
});

test("deletes one local project and enforces project capacity for duplication/import", () => {
  const one = addLocalStudioProject([], "One");
  if (!one.ok || !one.project) return;
  const removed = deleteLocalStudioProject(one.projects, one.project.id);
  assert.deepEqual(removed, { ok: true, projects: [] });
  const many = Array.from({ length: 12 }, (_, index) => ({
    id: "project-" + index,
    name: "Project " + index,
    createdAt: index,
    updatedAt: index,
    files: { "index.html": "<p>ok</p>" },
  }));
  assert.deepEqual(duplicateLocalStudioProject(many, "project-0"), { ok: false, reason: "size_limit" });
  const archive = exportLocalStudioProject(many[0]);
  assert.ok(archive);
  if (archive) assert.deepEqual(importLocalStudioProject(many, archive), { ok: false, reason: "size_limit" });
});


test("builds a nested local project tree and hides empty-folder markers", () => {
  const tree = buildLocalStudioProjectTree({
    "index.html": "<html></html>",
    "src/components/App.tsx": "export default 1;",
    "src/styles/site.css": "body{}",
    "public/empty/.keep": "",
  });
  assert.deepEqual(tree.map((node) => node.name), ["public", "src", "index.html"]);
  assert.deepEqual(tree[0].children.map((node) => node.name), ["empty"]);
  assert.deepEqual(tree[1].children.map((node) => node.name), ["components", "styles"]);
  assert.equal(tree[1].children[0].children[0].filePath, "src/components/App.tsx");
  assert.equal(tree[0].children[0].filePath, undefined);
});

test("filters the project tree while retaining matching parent folders", () => {
  const tree = buildLocalStudioProjectTree({
    "src/components/App.tsx": "",
    "src/components/Card.tsx": "",
    "src/styles/site.css": "",
    "README.md": "",
  });
  const filtered = filterLocalStudioProjectTree(tree, "App.tsx");
  assert.deepEqual(filtered.map((node) => node.name), ["src"]);
  assert.deepEqual(filtered[0].children.map((node) => node.name), ["components"]);
  assert.deepEqual(filtered[0].children[0].children.map((node) => node.name), ["App.tsx"]);
  assert.equal(filterLocalStudioProjectTree(tree, "").length, tree.length);
});


test("rejects file and folder path collisions that would make the tree ambiguous", () => {
  const created = addLocalStudioProject([], "Tree");
  assert.equal(created.ok, true);
  if (!created.ok || !created.project) return;
  const withChild = createLocalStudioFile(created.projects, created.project.id, "src/app.ts", "x");
  assert.equal(withChild.ok, true);
  if (!withChild.ok) return;
  const withSecond = createLocalStudioFile(withChild.projects, created.project.id, "src/other.ts", "y");
  assert.equal(withSecond.ok, true);
  if (!withSecond.ok) return;
  assert.deepEqual(
    createLocalStudioFile(withSecond.projects, created.project.id, "src", "file"),
    { ok: false, reason: "invalid_path" },
  );
  assert.deepEqual(
    createLocalStudioFile(withSecond.projects, created.project.id, "src/app.ts/child.ts", "child"),
    { ok: false, reason: "invalid_path" },
  );
  assert.deepEqual(
    renameOrMoveLocalStudioFile(withSecond.projects, created.project.id, "src/other.ts", "src/app.ts/child.ts"),
    { ok: false, reason: "invalid_path" },
  );
});

test("rejects imported archives with file-folder path collisions", () => {
  const archive = JSON.stringify({
    format: "mantiqatix.studio-project",
    version: 1,
    project: { name: "Invalid tree", files: { "src": "file", "src/app.ts": "child" } },
  });
  assert.deepEqual(importLocalStudioProject([], archive), { ok: false, reason: "invalid_archive" });
});
