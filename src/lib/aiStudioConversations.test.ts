import test from "node:test";
import assert from "node:assert/strict";
import {
  LEGACY_STUDIO_CONVERSATIONS_KEY,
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
