import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { attachContextRow, chatState } from "./mock-chat-store";
import { findWf02Order } from "./mock-contract-orders";
import { findMockProject } from "./mock-quote-project";
import { findMockQuote } from "./mock-quote-store";

import type { MockConversation } from "./mock-chat-seed";
import type { ChatCaller } from "./mock-chat-store";

export function projectOfContext(kind: string, id: string): string | null {
  if (kind === "DESIGN_PROJECT") return findMockProject(id)?.id ?? null;
  if (kind === "QUOTE") return findMockQuote(id)?.projectId ?? null;
  if (kind === "ORDER")
    return findMockQuote(findWf02Order(id)?.sourceQuoteId ?? "")?.projectId ?? null;
  return null;
}
/** BE `ConversationStatus.ended()` / `ConversationRepositoryAdapter.ENDED`: an ended thread is not reused. */
const ENDED: readonly string[] = ["RESOLVED", "AUTO_CLOSED", "CLOSED"];

export function openMockProjectConversation(
  customerId: string,
  projectId: string | null,
  caller: ChatCaller,
  now = Date.now(),
) {
  const existing = chatState().conversations.find(
    (c) =>
      c.customerId === customerId &&
      (c.projectId ?? null) === projectId &&
      !ENDED.includes(c.status) &&
      !c.mergedIntoId,
  );
  if (existing) return { conversation: existing, reused: true };
  const conversation: MockConversation = {
    id: crypto.randomUUID(),
    customerId,
    projectId,
    subject: projectId ? (findMockProject(projectId)?.name ?? "") : L.general,
    status: "ASSIGNED",
    assignedAgentId: caller.id,
    escalationReason: null,
    firstResponseDueAt: null,
    firstRespondedAt: null,
    resolutionDueAt: null,
    resolvedAt: null,
    reopenUntil: null,
    csatScore: null,
    csatComment: null,
    csatSubmittedAt: null,
    createdAt: new Date(now).toISOString(),
    lastMessageSeq: 0,
    lastMessageAt: null,
    general: !projectId,
    statusChangedAt: new Date(now).toISOString(),
  };
  chatState().conversations.push(conversation);
  if (projectId) attachContextRow(conversation, "DESIGN_PROJECT", projectId, now);
  return { conversation, reused: false };
}
