import test from "node:test";
import assert from "node:assert/strict";
import {
  LEGACY_STUDIO_CONVERSATIONS_KEY,
  LEGACY_STUDIO_CONVERSATIONS_OWNER_KEY,
  releaseLegacyConversationMigration,
  parseStudioAssistantConversations,
  readStudioAssistantConversations,
  studioConversationsStorageKey,
  writeStudioAssistantConversations,
} from "./aiStudioConversations";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    values,
  };
}

const chat = (id: string, title: string) => ({
  id,
  title,
  updatedAt: 100,
  messages: [{ role: "user" as const, text: title }],
});

test("uses an independent storage key for each project", () => {
  assert.notEqual(studioConversationsStorageKey("project-a"), studioConversationsStorageKey("project-b"));
  assert.equal(studioConversationsStorageKey(""), "mantiqatix:ai-studio:conversations:v2:workspace");
});

test("migrates legacy global chats into the first project and then isolates other projects", () => {
  const storage = memoryStorage({ [LEGACY_STUDIO_CONVERSATIONS_KEY]: JSON.stringify([chat("old", "Legacy chat")]) });
  const first = readStudioAssistantConversations(storage, "project-a");
  assert.equal(first[0]?.id, "old");
  assert.equal(writeStudioAssistantConversations(storage, "project-a", first), true);
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_KEY), null);
  assert.equal(readStudioAssistantConversations(storage, "project-a")[0]?.id, "old");
  assert.deepEqual(readStudioAssistantConversations(storage, "project-b"), []);
});


test("legacy history is claimed by the first project before any write", () => {
  const storage = memoryStorage({ [LEGACY_STUDIO_CONVERSATIONS_KEY]: JSON.stringify([chat("old", "Legacy chat")]) });
  assert.equal(readStudioAssistantConversations(storage, "project-a")[0]?.id, "old");
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_OWNER_KEY), "project-a");
  assert.deepEqual(readStudioAssistantConversations(storage, "project-b"), []);
  assert.equal(writeStudioAssistantConversations(storage, "project-b", [chat("b", "B chat")]), true);
  assert.notEqual(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_KEY), null);
  assert.equal(readStudioAssistantConversations(storage, "project-a")[0]?.id, "old");
  assert.equal(writeStudioAssistantConversations(storage, "project-a", [chat("old", "Legacy chat")]), true);
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_KEY), null);
  assert.deepEqual(readStudioAssistantConversations(storage, "project-b").map((item) => item.id), ["b"]);
});

test("deleting the migration owner releases legacy history for the next active project", () => {
  const storage = memoryStorage({ [LEGACY_STUDIO_CONVERSATIONS_KEY]: JSON.stringify([chat("old", "Legacy chat")]) });
  assert.equal(readStudioAssistantConversations(storage, "project-a")[0]?.id, "old");
  releaseLegacyConversationMigration(storage, "project-a");
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_OWNER_KEY), null);
  assert.equal(readStudioAssistantConversations(storage, "project-b")[0]?.id, "old");
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_OWNER_KEY), "project-b");
});


test("legacy workspace history is not copied into a later project", () => {
  const storage = memoryStorage({ [LEGACY_STUDIO_CONVERSATIONS_KEY]: JSON.stringify([chat("old", "Workspace history")]) });
  assert.equal(readStudioAssistantConversations(storage, "")[0]?.id, "old");
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_OWNER_KEY), "workspace");
  assert.deepEqual(readStudioAssistantConversations(storage, "project-a"), []);
  assert.equal(writeStudioAssistantConversations(storage, "", [chat("w", "Workspace chat")]), true);
  assert.equal(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_KEY), null);
});

test("fails closed when a legacy conversation owner cannot be recorded", () => {
  const storage = {
    getItem: (key: string) => key === LEGACY_STUDIO_CONVERSATIONS_KEY ? JSON.stringify([chat("old", "Legacy")]) : null,
    setItem: () => { throw new Error("storage unavailable"); },
    removeItem: () => {},
  };
  assert.deepEqual(readStudioAssistantConversations(storage, "project-a"), []);
  assert.deepEqual(readStudioAssistantConversations(storage, "project-b"), []);
});

test("scoped conversations override legacy history", () => {
  const storage = memoryStorage({
    [LEGACY_STUDIO_CONVERSATIONS_KEY]: JSON.stringify([chat("old", "Legacy")]),
    [studioConversationsStorageKey("project-a")]: JSON.stringify([chat("new", "Scoped")]),
  });
  assert.equal(readStudioAssistantConversations(storage, "project-a")[0]?.id, "new");
});

test("bounds malformed, oversized and untrusted conversation records", () => {
  assert.deepEqual(parseStudioAssistantConversations("{bad"), []);
  assert.deepEqual(parseStudioAssistantConversations("x".repeat(220001)), []);
  const invalid = [{ id: 9, title: null, updatedAt: "now", messages: [] }];
  assert.deepEqual(parseStudioAssistantConversations(JSON.stringify(invalid)), []);
  const large = Array.from({ length: 30 }, (_, index) => chat("c" + index, "Chat " + index));
  const storage = memoryStorage();
  assert.equal(writeStudioAssistantConversations(storage, "project-a", large), true);
  assert.equal(readStudioAssistantConversations(storage, "project-a").length, 20);
  assert.equal(writeStudioAssistantConversations(storage, "project-b", large), true);
  assert.equal(readStudioAssistantConversations(storage, "project-a").length, 20);
});
