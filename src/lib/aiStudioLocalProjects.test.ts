import test from "node:test";
import assert from "node:assert/strict";
import {
  addLocalStudioProject,
  createLocalStudioFile,
  deleteLocalStudioFile,
  isSafeLocalStudioPath,
  readLocalStudioProjects,
  renameLocalStudioProject,
  renameOrMoveLocalStudioFile,
  saveLocalStudioFile,
  LOCAL_STUDIO_PROJECTS_KEY,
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
  for (const path of ["../secret.txt", "/root.txt", ".env", "src/.env.local", "node_modules/pkg.js", "src\\\u0000bad"]) {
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
