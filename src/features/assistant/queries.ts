/**
 * Query của trợ lý. Mọi hook nhận `enabled`: component tính nó bằng `useAssistantGate(perm)` (cờ `ASSISTANT_UI` và
 * mã quyền), nên khi cờ tắt hoặc thiếu quyền thì không có lệnh mạng nào tới `/assistant`.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ASSISTANT_LIMITS, ASSISTANT_QUERY_ROOT } from "@/constants/assistant";

import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  getCartonInvestigation,
  getCollections,
  getErrorExplanation,
  getMatchSuggestions,
  getNextSteps,
  getPriceReview,
  getProductionFollowUps,
  getWorkQueue,
} from "./api";
import {
  getCapabilities,
  getToday,
  getTranscript,
  getUsage,
  listConversations,
  listMarkedAnswers,
} from "./api-chat";

import type { MarkedAnswerParams, UsageParams } from "./types";

export const assistantKeys = {
  all: [ASSISTANT_QUERY_ROOT] as const,
  workQueue: (warehouse: string | null) => [...assistantKeys.all, "work-queue", warehouse] as const,
  nextSteps: (orderNumber: string) => [...assistantKeys.all, "next-steps", orderNumber] as const,
  priceReview: (quoteId: string) => [...assistantKeys.all, "price-review", quoteId] as const,
  matchSuggestions: (transactionId: string) =>
    [...assistantKeys.all, "match-suggestions", transactionId] as const,
  collections: () => [...assistantKeys.all, "collections"] as const,
  carton: (lpn: string) => [...assistantKeys.all, "carton", lpn] as const,
  followUps: () => [...assistantKeys.all, "production-follow-ups"] as const,
  errorExplanation: (code: string) => [...assistantKeys.all, "error-explanation", code] as const,
  capabilities: () => [...assistantKeys.all, "capabilities"] as const,
  today: () => [...assistantKeys.all, "today"] as const,
  conversations: () => [...assistantKeys.all, "conversations"] as const,
  conversationPage: (page: number) => [...assistantKeys.conversations(), page] as const,
  transcripts: () => [...assistantKeys.all, "transcript"] as const,
  transcript: (conversationId: string) => [...assistantKeys.transcripts(), conversationId] as const,
  markedAnswersAll: () => [...assistantKeys.all, "marked-answers"] as const,
  markedAnswers: (params: MarkedAnswerParams) =>
    [...assistantKeys.markedAnswersAll(), params] as const,
  usage: (params: UsageParams) => [...assistantKeys.all, "usage", params] as const,
};

export function useWorkQueue(warehouse: string | null, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.workQueue(warehouse),
    queryFn: ({ signal }) => getWorkQueue(warehouse ?? undefined, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useNextSteps(orderNumber: string, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.nextSteps(orderNumber),
    queryFn: ({ signal }) => getNextSteps(orderNumber, signal),
    enabled: enabled && orderNumber.length > 0,
    ...QUERY_TIMES.detail,
  });
}

export function usePriceReview(quoteId: string, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.priceReview(quoteId),
    queryFn: ({ signal }) => getPriceReview(quoteId, signal),
    enabled: enabled && quoteId.length > 0,
    ...QUERY_TIMES.detail,
  });
}

export function useMatchSuggestions(transactionId: string, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.matchSuggestions(transactionId),
    queryFn: ({ signal }) => getMatchSuggestions(transactionId, signal),
    enabled: enabled && transactionId.length > 0,
    ...QUERY_TIMES.detail,
  });
}

export function useCollections(enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.collections(),
    queryFn: ({ signal }) => getCollections(signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

export function useCartonInvestigation(lpn: string, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.carton(lpn),
    queryFn: ({ signal }) => getCartonInvestigation(lpn, signal),
    enabled: enabled && lpn.length > 0,
    ...QUERY_TIMES.detail,
  });
}

export function useProductionFollowUps(enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.followUps(),
    queryFn: ({ signal }) => getProductionFollowUps(signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

export function useErrorExplanation(code: string | null, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.errorExplanation(code ?? ""),
    queryFn: ({ signal }) => getErrorExplanation(code ?? "", signal),
    enabled: enabled && code !== null && code.length > 0,
    ...QUERY_TIMES.master,
  });
}

export function useCapabilities(enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.capabilities(),
    queryFn: ({ signal }) => getCapabilities(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** BE cho `/today` 1 lần mỗi phút: không gọi lại sớm hơn 60 giây. */
export function useToday(enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.today(),
    queryFn: ({ signal }) => getToday(signal),
    enabled,
    staleTime: ASSISTANT_LIMITS.todayStaleMs,
    refetchOnWindowFocus: false,
  });
}

export function useConversations(page: number, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.conversationPage(page),
    queryFn: ({ signal }) => listConversations(page, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

export function useTranscript(conversationId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.transcript(conversationId ?? ""),
    queryFn: ({ signal }) => getTranscript(conversationId ?? "", signal),
    enabled: enabled && conversationId !== null,
    ...QUERY_TIMES.detail,
  });
}

export function useMarkedAnswers(params: MarkedAnswerParams, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.markedAnswers(params),
    queryFn: ({ signal }) => listMarkedAnswers(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

export function useUsage(params: UsageParams, enabled: boolean) {
  return useQuery({
    queryKey: assistantKeys.usage(params),
    queryFn: ({ signal }) => getUsage(params, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}
