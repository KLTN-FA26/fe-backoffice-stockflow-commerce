/**
 * Chat workspace API (CHAT-HOP-DONG §3.3): scope counts, the log, the people a conversation can go to, internal
 * questions of a conversation, merge, snooze, Sales reopen, document candidates and the customer overview (D13).
 * Parse at the boundary.
 */

import { api } from "@/lib/api/client";

import {
  chatConversationSchema,
  chatCustomerOverviewSchema,
  chatLogSchema,
  consulteeListSchema,
  documentCandidateListSchema,
  inboxCountsSchema,
  internalRequestListSchema,
  internalRequestSchema,
  supervisorListSchema,
} from "./schemas";

import type { ChatAttachableContext } from "@/constants";

const conv = (id: string, suffix = "") => `/chat/conversations/${encodeURIComponent(id)}${suffix}`;
const parseConversation = (data: unknown) => chatConversationSchema.parse(data);

/** D12.7: counts of the scope tabs ("Của tôi 3"). */
export async function getInboxCounts(signal?: AbortSignal) {
  const { data } = await api.get<unknown>("/chat/inbox/counts", { signal });
  return inboxCountsSchema.parse(data);
}

/** D12.2: the conversation's log, the oldest first (staff only). */
export async function listEvents(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(conv(id, "/events"), { signal });
  return chatLogSchema.parse(data);
}

/** D6.1: whom an escalation can go to. */
export async function listSupervisors(signal?: AbortSignal) {
  const { data } = await api.get<unknown>("/chat/supervisors", { signal });
  return supervisorListSchema.parse(data);
}

/** D4: colleagues who answer internal questions (without the caller). */
export async function listConsultees(q: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>("/chat/consultees", {
    params: { q, limit: 20 },
    signal,
  });
  return consulteeListSchema.parse(data);
}

export async function listConversationRequests(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(conv(id, "/internal-requests"), { signal });
  return internalRequestListSchema.parse(data);
}

/** D4: ask a named colleague; `wait` moves the conversation to WAITING_ON_INTERNAL (201). */
export async function askInternal(input: {
  id: string;
  assigneeId: string;
  question: string;
  contextId?: string;
  wait: boolean;
}) {
  const { id, contextId, ...body } = input;
  const { data } = await api.post<unknown>(conv(id, "/internal-requests"), {
    ...body,
    ...(contextId ? { contextId } : {}),
  });
  return internalRequestSchema.parse(data);
}

export async function withdrawInternal(input: { id: string; requestId: string; note?: string }) {
  const { data } = await api.post<unknown>(
    conv(input.id, `/internal-requests/${encodeURIComponent(input.requestId)}/withdrawal`),
    input.note ? { note: input.note } : {},
  );
  return internalRequestSchema.parse(data);
}

/** D7: open conversations of the same customer the caller may merge this one into. */
export async function listMergeCandidates(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(conv(id, "/merge-candidates"), { signal });
  return chatConversationSchema.array().parse(data);
}

/** D7: answers the TARGET's detail. */
export async function mergeConversation(input: { id: string; targetId: string; note?: string }) {
  const { data } = await api.post<unknown>(conv(input.id, "/merge"), {
    targetId: input.targetId,
    ...(input.note ? { note: input.note } : {}),
  });
  return parseConversation(data);
}

/** D8: `until` is an ISO instant. */
export async function snoozeConversation(input: { id: string; until: string }) {
  const { data } = await api.post<unknown>(conv(input.id, "/snooze"), { until: input.until });
  return parseConversation(data);
}

export async function unsnoozeConversation(input: { id: string }) {
  const { data } = await api.delete<unknown>(conv(input.id, "/snooze"));
  return parseConversation(data);
}

/** D9: the same conversation (200) inside the reopen window, or a continuation (201) past it. */
export async function reopenConversation(input: { id: string }) {
  const { data } = await api.post<unknown>(conv(input.id, "/reopen"));
  return parseConversation(data);
}

/** D12.6: the customer's documents of one kind to attach (PRODUCT from the catalogue). */
export async function listDocuments(
  customerId: string,
  params: { kind: ChatAttachableContext; q: string; limit: number },
  signal?: AbortSignal,
) {
  const { data } = await api.get<unknown>(
    `/chat/customers/${encodeURIComponent(customerId)}/documents`,
    {
      params: { kind: params.kind, ...(params.q ? { q: params.q } : {}), limit: params.limit },
      signal,
    },
  );
  return documentCandidateListSchema.parse(data);
}

/** S16 + D13: customer profile, documents, open installments, receivable standing, open orders. */
export async function getCustomerOverview(customerId: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(
    `/chat/customers/${encodeURIComponent(customerId)}/overview`,
    { signal },
  );
  return chatCustomerOverviewSchema.parse(data);
}
