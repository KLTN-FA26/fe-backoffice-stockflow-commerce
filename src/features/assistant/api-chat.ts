/**
 * Lệnh gọi của khung chat trợ lý và hai trang quản trị (BE `AssistantController`, `AssistantPanelController`,
 * `AssistantFeedbackController`, `AssistantUsageController`). Parse zod một lần ở đây.
 *
 * Hỏi thường (`POST …/messages`) gửi `Idempotency-Key` theo `lib/api/idempotency.ts`; stream thì không (BE trả 400).
 */
import { ASSISTANT_API, ASSISTANT_LIMITS } from "@/constants/assistant";

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { markedAnswerPageDto, markedAnswerParams, usageDto, usageParams } from "./schemas-admin";
import {
  answerDto,
  askInput,
  capabilitiesDto,
  conversationDto,
  conversationPageDto,
  feedbackInput,
  todayDto,
  transcriptDto,
} from "./schemas-chat";

import type {
  Answer,
  AskInput,
  Capabilities,
  Conversation,
  ConversationPage,
  FeedbackInput,
  MarkedAnswerPage,
  MarkedAnswerParams,
  Today,
  TranscriptEntry,
  Usage,
  UsageParams,
} from "./types";

export async function getCapabilities(signal?: AbortSignal): Promise<Capabilities> {
  const { data } = await api.get<unknown>(ASSISTANT_API.capabilities, { signal });
  return capabilitiesDto.parse(data);
}

export async function getToday(signal?: AbortSignal): Promise<Today> {
  const { data } = await api.get<unknown>(ASSISTANT_API.today, { signal });
  return todayDto.parse(data);
}

export async function listConversations(
  page: number,
  signal?: AbortSignal,
): Promise<ConversationPage> {
  const { data } = await api.get<unknown>(ASSISTANT_API.conversations, {
    params: { page, size: ASSISTANT_LIMITS.conversationsPageSize },
    signal,
  });
  return conversationPageDto.parse(data);
}

export async function startConversation(): Promise<Conversation> {
  const { data } = await api.post<unknown>(ASSISTANT_API.conversations);
  return conversationDto.parse(data);
}

export async function getTranscript(
  conversationId: string,
  signal?: AbortSignal,
): Promise<TranscriptEntry[]> {
  const { data } = await api.get<unknown>(ASSISTANT_API.messages(conversationId), { signal });
  return transcriptDto.parse(data);
}

export async function askQuestion(
  conversationId: string,
  input: AskInput,
  idempotencyKey?: string,
): Promise<Answer> {
  const { data } = await api.post<unknown>(
    ASSISTANT_API.messages(conversationId),
    askInput.parse(input),
    idempotencyRequestConfig(idempotencyKey),
  );
  return answerDto.parse(data);
}

export async function rateAnswer(
  conversationId: string,
  messageId: string,
  input: FeedbackInput,
): Promise<void> {
  const body = feedbackInput.parse(input);
  await api.post(ASSISTANT_API.feedback(conversationId, messageId), {
    verdict: body.verdict,
    ...(body.reason ? { reason: body.reason } : {}),
  });
}

export async function listMarkedAnswers(
  params: MarkedAnswerParams,
  signal?: AbortSignal,
): Promise<MarkedAnswerPage> {
  const { data } = await api.get<unknown>(ASSISTANT_API.markedAnswers, {
    params: markedAnswerParams.parse(params),
    signal,
  });
  return markedAnswerPageDto.parse(data);
}

export async function getUsage(params: UsageParams, signal?: AbortSignal): Promise<Usage> {
  const { data } = await api.get<unknown>(ASSISTANT_API.usage, {
    params: usageParams.parse(params),
    signal,
  });
  return usageDto.parse(data);
}
