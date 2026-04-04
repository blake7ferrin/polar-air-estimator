import { createChatMessage, getChatMessagesBySession } from "../db";

export interface OperatorMemorySnapshot {
  lastIntent?: string;
  lastQuery?: string;
}

export interface OperatorPendingAction {
  id: string;
  type: "create_customer" | "create_lead" | "create_job" | "create_estimate";
  title: string;
  summary: string;
  ready: boolean;
  missingFields: string[];
  payload: Record<string, unknown>;
}

const MEMORY_PREFIX = "operator:";

function parseToolResults(raw: unknown): OperatorMemorySnapshot | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }

  const value = raw as Record<string, unknown>;
  return {
    lastIntent: typeof value.intent === "string" ? value.intent : undefined,
    lastQuery: typeof value.query === "string" ? value.query : undefined,
  };
}

function parsePendingAction(raw: unknown): OperatorPendingAction | null | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }

  const value = raw as Record<string, unknown>;
  if (!("pendingAction" in value)) {
    return undefined;
  }

  const pendingAction = value.pendingAction;
  if (pendingAction === null) {
    return null;
  }

  if (!pendingAction || typeof pendingAction !== "object") {
    return undefined;
  }

  return pendingAction as OperatorPendingAction;
}

export async function loadOperatorMemory(sessionId: string): Promise<OperatorMemorySnapshot> {
  const messages = await getChatMessagesBySession(`${MEMORY_PREFIX}${sessionId}`).catch(() => []);
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const parsed = parseToolResults(messages[i]?.toolResults);
    if (parsed?.lastIntent || parsed?.lastQuery) {
      return parsed;
    }
  }

  return {};
}

export async function saveOperatorMessage(input: {
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  toolResults?: Record<string, unknown>;
}) {
  await createChatMessage({
    sessionId: `${MEMORY_PREFIX}${input.sessionId}`,
    role: input.role,
    content: input.content,
    toolResults: input.toolResults,
  });
}

export async function getOperatorHistory(sessionId: string) {
  const messages = await getChatMessagesBySession(`${MEMORY_PREFIX}${sessionId}`).catch(() => []);
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
  }));
}

export async function savePendingOperatorAction(sessionId: string, action: OperatorPendingAction | null) {
  await createChatMessage({
    sessionId: `${MEMORY_PREFIX}${sessionId}`,
    role: "system",
    content: action ? `Pending action: ${action.title}` : "Pending action cleared",
    toolResults: { pendingAction: action },
  });
}

export async function loadPendingOperatorAction(sessionId: string): Promise<OperatorPendingAction | null> {
  const messages = await getChatMessagesBySession(`${MEMORY_PREFIX}${sessionId}`).catch(() => []);
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const parsed = parsePendingAction(messages[i]?.toolResults);
    if (parsed === null) {
      return null;
    }

    if (parsed) {
      return parsed;
    }
  }

  return null;
}
