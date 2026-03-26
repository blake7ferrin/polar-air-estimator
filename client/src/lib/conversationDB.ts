/**
 * IndexedDB-based conversation persistence layer.
 * Stores full message history, metadata, and file references for each chat thread.
 */

const DB_NAME = "polar-air-conversations";
const DB_VERSION = 1;
const STORE_NAME = "conversations";

export type StoredMessage = {
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
  fileAttachments?: FileAttachment[];
  timestamp: number;
};

export type FileAttachment = {
  name: string;
  type: string;
  size: number;
  url: string; // S3 URL after upload
  isImage: boolean;
};

export type Conversation = {
  id: string;
  title: string;
  messages: StoredMessage[];
  createdAt: number;
  updatedAt: number;
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllConversations(): Promise<Conversation[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => {
      const convos = request.result as Conversation[];
      // Sort by updatedAt descending (most recent first)
      convos.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(convos);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getConversation(id: string): Promise<Conversation | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function saveConversation(convo: Conversation): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put(convo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function renameConversation(id: string, newTitle: string): Promise<void> {
  const convo = await getConversation(id);
  if (!convo) return;
  convo.title = newTitle;
  convo.updatedAt = Date.now();
  await saveConversation(convo);
}

/**
 * Auto-generate a title from the first user message.
 * Truncates to ~40 chars and adds ellipsis if needed.
 */
export function generateTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\n/g, " ").trim();
  if (cleaned.length <= 40) return cleaned;
  return cleaned.slice(0, 37) + "...";
}
