/**
 * Lệnh gọi các việc trợ lý gắn vào màn có sẵn (contract §1–§4). Mọi lệnh đi qua `api` (đã gỡ vỏ `{success, data}`),
 * parse zod một lần ở đây. Lệnh viết nháp KHÔNG gửi `Idempotency-Key`: mỗi lần "Soạn lại" là một bản mới.
 */
import { ASSISTANT_API } from "@/constants/assistant";

import { api } from "@/lib/api/client";

import {
  chatSummaryDto,
  draftEnvelopeDto,
  errorExplanationDto,
  nextStepsDto,
  replyDraftDto,
  replyDraftInput,
  workQueueDto,
} from "./schemas";
import {
  collectionsDto,
  matchSuggestionsDto,
  priceReviewDto,
  reminderDraftInput,
} from "./schemas-money";
import { cartonInvestigationDto, followUpsDto } from "./schemas-operations";

import type {
  AssistantDraft,
  CartonInvestigation,
  ChatSummary,
  Collections,
  ErrorExplanation,
  FollowUps,
  MatchSuggestions,
  NextSteps,
  PriceReview,
  ReminderDraftInput,
  ReplyDraft,
  ReplyDraftInput,
  WorkQueue,
} from "./types";

/** `warehouse` là tiền tố mã kho (contract §3.1: "a code prefix, any case"), không phải id. */
export async function getWorkQueue(warehouse?: string, signal?: AbortSignal): Promise<WorkQueue> {
  const { data } = await api.get<unknown>(ASSISTANT_API.workQueue, {
    params: warehouse ? { warehouse } : undefined,
    signal,
  });
  return workQueueDto.parse(data);
}

export async function getNextSteps(orderNumber: string, signal?: AbortSignal): Promise<NextSteps> {
  const { data } = await api.get<unknown>(ASSISTANT_API.nextSteps(orderNumber), { signal });
  return nextStepsDto.parse(data);
}

export async function getPriceReview(quoteId: string, signal?: AbortSignal): Promise<PriceReview> {
  const { data } = await api.get<unknown>(ASSISTANT_API.priceReview(quoteId), { signal });
  return priceReviewDto.parse(data);
}

export async function getMatchSuggestions(
  transactionId: string,
  signal?: AbortSignal,
): Promise<MatchSuggestions> {
  const { data } = await api.get<unknown>(ASSISTANT_API.matchSuggestions(transactionId), {
    signal,
  });
  return matchSuggestionsDto.parse(data);
}

export async function getCollections(signal?: AbortSignal): Promise<Collections> {
  const { data } = await api.get<unknown>(ASSISTANT_API.collections, { signal });
  return collectionsDto.parse(data);
}

export async function draftReminder(
  installmentId: string,
  input: ReminderDraftInput,
): Promise<AssistantDraft> {
  const { data } = await api.post<unknown>(
    ASSISTANT_API.reminderDraft(installmentId),
    reminderDraftInput.parse(input),
  );
  return draftEnvelopeDto.parse(data).draft;
}

export async function getCartonInvestigation(
  lpn: string,
  signal?: AbortSignal,
): Promise<CartonInvestigation> {
  const { data } = await api.get<unknown>(ASSISTANT_API.cartonInvestigation(lpn), { signal });
  return cartonInvestigationDto.parse(data);
}

export async function getProductionFollowUps(signal?: AbortSignal): Promise<FollowUps> {
  const { data } = await api.get<unknown>(ASSISTANT_API.productionFollowUps, { signal });
  return followUpsDto.parse(data);
}

export async function draftProducerMessage(productionOrderId: string): Promise<AssistantDraft> {
  const { data } = await api.post<unknown>(ASSISTANT_API.producerMessageDraft(productionOrderId));
  return draftEnvelopeDto.parse(data).draft;
}

export async function draftReply(
  conversationId: string,
  input: ReplyDraftInput,
): Promise<ReplyDraft> {
  const body = replyDraftInput.parse(input);
  const { data } = await api.post<unknown>(
    ASSISTANT_API.replyDraft(conversationId),
    body.instruction ? body : {},
  );
  return replyDraftDto.parse(data);
}

export async function summarizeChat(conversationId: string): Promise<ChatSummary> {
  const { data } = await api.post<unknown>(ASSISTANT_API.chatSummary(conversationId));
  return chatSummaryDto.parse(data);
}

export async function getErrorExplanation(
  errorCode: string,
  signal?: AbortSignal,
): Promise<ErrorExplanation> {
  const { data } = await api.get<unknown>(ASSISTANT_API.errorExplanation(errorCode), { signal });
  return errorExplanationDto.parse(data);
}
