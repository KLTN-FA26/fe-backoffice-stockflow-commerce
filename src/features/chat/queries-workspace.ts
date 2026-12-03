/**
 * Chat workspace queries (CHAT-HOP-DONG §4.4): scope counts, the log, internal questions, the people a conversation
 * can go to, merge candidates, document candidates, and the merged history. The socket invalidates them
 * (`realtime.ts`); polling stays a slow safety net.
 */

import { useQuery } from "@tanstack/react-query";

import { CHAT_BADGE_POLL_MS } from "@/constants";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";

import { listMessages } from "./api";
import { getInternalRequest, listInternalRequests } from "./api-requests";
import {
  getInboxCounts,
  listConsultees,
  listConversationRequests,
  listDocuments,
  listEvents,
  listMergeCandidates,
  listSupervisors,
} from "./api-workspace";
import { chatKeys } from "./keys";
import { usePolling } from "./polling";

import type { ChatAttachableContext } from "@/constants";
import type { InternalRequestParams } from "./api-requests";

export function useInboxCounts(enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.counts(),
    queryFn: ({ signal }) => getInboxCounts(signal),
    enabled,
    ...usePolling(CHAT_BADGE_POLL_MS),
  });
}

export function useEvents(id: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.events(id),
    queryFn: ({ signal }) => listEvents(id, signal),
    enabled,
    ...usePolling(),
  });
}

export function useConversationRequests(id: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.conversationRequests(id),
    queryFn: ({ signal }) => listConversationRequests(id, signal),
    enabled,
  });
}

export function useSupervisors(enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.supervisors(),
    queryFn: ({ signal }) => listSupervisors(signal),
    enabled,
  });
}

export function useConsultees(q: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.consultees(q),
    queryFn: ({ signal }) => listConsultees(q, signal),
    enabled,
  });
}

export function useMergeCandidates(id: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.mergeCandidates(id),
    queryFn: ({ signal }) => listMergeCandidates(id, signal),
    enabled,
  });
}

export function useDocuments(
  customerId: string,
  kind: ChatAttachableContext,
  q: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: chatKeys.documents(customerId, kind, q),
    queryFn: ({ signal }) =>
      listDocuments(customerId, { kind, q, limit: CHAT_WORKSPACE_LIMITS.documentLimit }, signal),
    enabled,
  });
}

/** D7: a merged source's messages, loaded when its block is opened (the target's readers read it). */
export function useMergedMessages(sourceId: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.messages(sourceId),
    queryFn: ({ signal }) => listMessages(sourceId, undefined, signal),
    enabled,
  });
}

export function useInternalRequests(params: InternalRequestParams, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.requestList(params),
    queryFn: ({ signal }) => listInternalRequests(params, signal),
    enabled,
    ...usePolling(CHAT_BADGE_POLL_MS),
  });
}

export function useInternalRequest(id: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.request(id),
    queryFn: ({ signal }) => getInternalRequest(id, signal),
    enabled,
  });
}
