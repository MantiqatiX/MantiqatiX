export type StudioAssistantMessage = {
  role: "user" | "model";
  text: string;
};

export type StudioAssistantConversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: StudioAssistantMessage[];
};

export const LEGACY_STUDIO_CONVERSATIONS_KEY = "mantiqatix:ai-studio:conversations:v1";
const STUDIO_CONVERSATIONS_PREFIX = "mantiqatix:ai-studio:conversations:v2:";

export function studioConversationsStorageKey(projectId: string): string {
  return STUDIO_CONVERSATIONS_PREFIX + (projectId || "workspace");
}

export function parseStudioAssistantConversations(raw: string | null): StudioAssistantConversation[] {
  if (!raw || raw.length > 220_000) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is StudioAssistantConversation => {
      if (!item || typeof item !== "object") return false;
      const chat = item as Partial<StudioAssistantConversation>;
      return typeof chat.id === "string" && typeof chat.title === "string" &&
        typeof chat.updatedAt === "number" && Array.isArray(chat.messages);
    }).slice(0, 20).map((chat) => ({
      id: chat.id,
      title: chat.title.slice(0, 80),
      updatedAt: chat.updatedAt,
      messages: chat.messages.filter((message): message is StudioAssistantMessage =>
        !!message && typeof message === "object" &&
        ((message as StudioAssistantMessage).role === "user" || (message as StudioAssistantMessage).role === "model") &&
        typeof (message as StudioAssistantMessage).text === "string"
      ).slice(-80).map((message) => ({ role: message.role, text: message.text.slice(0, 8000) })),
    }));
  } catch {
    return [];
  }
}

export function readStudioAssistantConversations(
  storage: Pick<Storage, "getItem">,
  projectId: string,
): StudioAssistantConversation[] {
  try {
    const scoped = storage.getItem(studioConversationsStorageKey(projectId));
    if (scoped !== null) return parseStudioAssistantConversations(scoped);
    return parseStudioAssistantConversations(storage.getItem(LEGACY_STUDIO_CONVERSATIONS_KEY));
  } catch {
    return [];
  }
}

function boundedConversations(conversations: StudioAssistantConversation[]): StudioAssistantConversation[] {
  let remaining = 100_000;
  const result: StudioAssistantConversation[] = [];
  for (const conversation of conversations.slice(0, 20)) {
    const messages: StudioAssistantMessage[] = [];
    for (const message of conversation.messages.slice(-30).reverse()) {
      if (remaining <= 0) break;
      const value = message.text.slice(-Math.min(6000, remaining));
      remaining -= value.length;
      messages.unshift({ role: message.role, text: value });
    }
    result.push({ ...conversation, title: conversation.title.slice(0, 80), messages });
    if (remaining <= 0) break;
  }
  return result;
}

export function writeStudioAssistantConversations(
  storage: Pick<Storage, "setItem" | "removeItem">,
  projectId: string,
  conversations: StudioAssistantConversation[],
): boolean {
  try {
    const bounded = boundedConversations(conversations);
    const serialized = JSON.stringify(bounded);
    if (serialized.length > 220_000) return false;
    storage.setItem(studioConversationsStorageKey(projectId), serialized);
    // The old global history is migrated into the first active project exactly once.
    if (projectId) storage.removeItem(LEGACY_STUDIO_CONVERSATIONS_KEY);
    return true;
  } catch {
    return false;
  }
}
