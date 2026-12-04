import { CHAT_PROJECT_API, CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { registerMockRoute } from "./mock-adapter";
import { chatError, guard, isError, READ, UPDATE } from "./mock-chat-http";
import { openMockProjectConversation } from "./mock-chat-projects";
import { chatPeople, chatState, messagesOf, messageView, postMessage } from "./mock-chat-store";
import { orderTotal, wf02Orders } from "./mock-contract-orders";
import { liveContractOf } from "./mock-contract-store";
import { appliedAmendmentsOf, supplementOf } from "./mock-quote-amendment-store";
import { findMockProject, quoteProjectView } from "./mock-quote-project";
import { findMockQuote, mockQuotes } from "./mock-quote-store";
import { bodyOf, ok, text } from "./mock-route-utils";
import { mockProjectRequests } from "./mock-routes-project-quote-requests";

import type { AxiosRequestConfig } from "axios";

const moves = new WeakMap<object, Map<string, { conversationId: string; copyId: string }>>();
async function move(config: AxiosRequestConfig) {
  const req = await guard(config, UPDATE, ["id", "messageId"]);
  if (isError(req)) return req;
  const source = chatState().conversations.find((c) => c.id === req.params.id);
  if (!source) return chatError("CHAT_CONVERSATION_NOT_FOUND");
  const original = messagesOf(source.id).find((m) => m.id === req.params.messageId);
  if (!original) return chatError("CHAT_MESSAGE_NOT_FOUND");
  const project = findMockProject(text(bodyOf(config).projectId));
  if (!project || project.customerId !== source.customerId)
    return chatError("CHAT_CONTEXT_NOT_FOUND");
  const key = original.id + project.id;
  const stored = moves.get(source)?.get(key);
  if (stored) {
    const copy = chatState().messages.find((m) => m.id === stored.copyId);
    if (copy)
      return ok({
        conversationId: stored.conversationId,
        copy: messageView(copy, await chatPeople()),
        replayed: true,
      });
  }
  if (source.assignedAgentId !== req.caller.id && !req.caller.supervisor)
    return chatError("CHAT_NOT_ASSIGNEE");
  if (source.status === "CLOSED") return chatError("CHAT_CONVERSATION_ENDED");
  if (
    original.card ||
    original.visibility !== "CUSTOMER" ||
    original.senderType === "SYSTEM" ||
    source.projectId === project.id
  )
    return chatError("VALIDATION_FAILED");
  const target = openMockProjectConversation(
    source.customerId,
    project.id,
    req.caller,
  ).conversation;
  const copy = postMessage(target, {
    ...original,
    attachments: original.attachments.map((a) => ({ ...a, id: crypto.randomUUID() })),
    clientMessageId: null,
  });
  postMessage(source, {
    kind: "TEXT",
    visibility: "CUSTOMER",
    senderType: "SYSTEM",
    senderId: null,
    body: L.moved + " " + project.name,
    clientMessageId: null,
    contextId: null,
    card: null,
    attachments: [],
    mentions: [],
  });
  const recorded = moves.get(source) ?? new Map();
  recorded.set(key, { conversationId: target.id, copyId: copy.id });
  moves.set(source, recorded);
  return ok({
    conversationId: target.id,
    copy: messageView(copy, await chatPeople()),
    replayed: false,
  });
}
async function dossier(config: AxiosRequestConfig) {
  const req = await guard(config, READ, ["projectId"]);
  if (isError(req)) return req;
  const project = findMockProject(req.params.projectId);
  if (!project) return chatError("CHAT_CONTEXT_NOT_FOUND");
  const quotes = mockQuotes().filter((q) => q.projectId === project.id);
  return ok({
    project: { id: project.id, name: project.name, status: "ACTIVE" },
    // Audit round 2 C4: a request answered by a quote names it (outcome QUOTED).
    requests: mockProjectRequests(project.id).map((r) => {
      const answered = quotes.find((q) => q.sourceRequestId === r.id && !supplementOf(q.id));
      return {
        ...r,
        outcome: answered ? "QUOTED" : null,
        card: null,
        quoteId: answered?.id ?? null,
        quoteNumber: answered?.quoteNumber ?? null,
      };
    }),
    quotes: quotes.map((q) => ({
      quote: {
        ...quoteProjectView(q),
        id: q.id,
        number: q.quoteNumber,
        kind: supplementOf(q.id) ? "SUPPLEMENT" : "STANDARD",
        baseNumber: findMockQuote(supplementOf(q.id)?.baseQuoteId ?? "")?.quoteNumber ?? null,
        status: q.status,
        revision: q.revision,
        validUntil: q.validUntil,
        requestKey: q.sourceRequestId ?? null,
      },
      card: null,
    })),
    orders: wf02Orders()
      .filter((o) => quotes.some((q) => q.convertedOrderId === o.orderId))
      .map((o) => {
        const c = liveContractOf(o.orderId);
        return {
          id: o.orderId,
          number: o.orderNumber,
          status: o.status,
          total: orderTotal(o),
          currency: "VND",
          quoteNumber: o.sourceQuoteNumber,
          contract: c
            ? {
                contract: { id: c.id, number: c.contractNumber, status: c.status, revision: 1 },
                card: null,
              }
            : null,
          amendments: appliedAmendmentsOf(o.sourceQuoteId ?? "").map((a) => ({
            supplementNumber: a.quoteNumber,
            appliedAt: a.appliedAt,
          })),
        };
      }),
  });
}
export function registerChatProjectMockRoutes() {
  registerMockRoute("POST", "/chat/conversations/:id/messages/:messageId/move", move);
  registerMockRoute(
    "GET",
    CHAT_PROJECT_API.dossier(":projectId").replace("%3AprojectId", ":projectId"),
    dossier,
  );
}
