import { useState, useEffect, useCallback, useRef } from "react";
import {
  getAllConversations,
  getConversation,
  saveConversation,
  deleteConversation as deleteConvo,
  renameConversation as renameConvo,
  generateTitle,
  type Conversation,
  type StoredMessage,
} from "@/lib/conversationDB";
import { nanoid } from "nanoid";

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load all conversations on mount
  useEffect(() => {
    getAllConversations().then((convos) => {
      setConversations(convos);
      setLoaded(true);
    });
  }, []);

  // Refresh the conversation list from IndexedDB
  const refreshList = useCallback(async () => {
    const convos = await getAllConversations();
    setConversations(convos);
  }, []);

  // Create a new conversation and set it as active
  const createNew = useCallback((): string => {
    const id = nanoid(16);
    const now = Date.now();
    const convo: Conversation = {
      id,
      title: "New Chat",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    // Don't persist until first message is sent
    setActiveId(id);
    setConversations((prev) => [convo, ...prev]);
    return id;
  }, []);

  // Start a fresh chat (no active conversation)
  const startFresh = useCallback((): string => {
    const id = createNew();
    return id;
  }, [createNew]);

  // Switch to an existing conversation
  const switchTo = useCallback(async (id: string) => {
    setActiveId(id);
  }, []);

  // Get messages for the active conversation
  const getMessages = useCallback(async (id: string): Promise<StoredMessage[]> => {
    const convo = await getConversation(id);
    return convo?.messages || [];
  }, []);

  // Save messages for a conversation (debounced)
  const saveMessages = useCallback(
    async (id: string, messages: StoredMessage[]) => {
      // Clear any pending save
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      const now = Date.now();

      // Update local state immediately
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === id);
        if (idx === -1) {
          // New conversation — generate title from first user message
          const firstUserMsg = messages.find((m) => m.role === "user");
          const title = firstUserMsg ? generateTitle(firstUserMsg.content) : "New Chat";
          const newConvo: Conversation = {
            id,
            title,
            messages,
            createdAt: now,
            updatedAt: now,
          };
          return [newConvo, ...prev];
        }

        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          messages,
          updatedAt: now,
          // Update title if it's still "New Chat" and we have a user message
          title:
            updated[idx].title === "New Chat" && messages.length > 0
              ? generateTitle(messages.find((m) => m.role === "user")?.content || "New Chat")
              : updated[idx].title,
        };
        // Re-sort so most recent is first
        updated.sort((a, b) => b.updatedAt - a.updatedAt);
        return updated;
      });

      // Debounce the actual IndexedDB write
      saveTimeoutRef.current = setTimeout(async () => {
        const existing = await getConversation(id);
        const firstUserMsg = messages.find((m) => m.role === "user");
        const title = existing?.title === "New Chat" || !existing
          ? (firstUserMsg ? generateTitle(firstUserMsg.content) : "New Chat")
          : existing.title;

        await saveConversation({
          id,
          title,
          messages,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        });
      }, 300);
    },
    []
  );

  // Delete a conversation
  const deleteConversation = useCallback(
    async (id: string) => {
      await deleteConvo(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
      }
    },
    [activeId]
  );

  // Rename a conversation
  const renameConversation = useCallback(async (id: string, newTitle: string) => {
    await renameConvo(id, newTitle);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );
  }, []);

  // Get the active conversation object
  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  return {
    conversations,
    activeId,
    activeConversation,
    loaded,
    createNew,
    startFresh,
    switchTo,
    getMessages,
    saveMessages,
    deleteConversation,
    renameConversation,
    refreshList,
  };
}
