/**
 * Mutation của trợ lý. Lệnh viết nháp không ghi dữ liệu nghiệp vụ (contract §0.1: chỉ đọc) nên không invalidate gì, và
 * tắt toast lỗi mặc định (`showErrorToast: false`): lỗi hiện ngay trong hộp nháp.
 */
import { createMutation } from "@/lib/api/query-factory";

import { draftProducerMessage, draftReminder, draftReply, summarizeChat } from "./api";
import { askQuestion, rateAnswer, startConversation } from "./api-chat";
import { assistantKeys } from "./queries";

import type { QueryClient } from "@tanstack/react-query";
import type { AskInput, FeedbackInput, ReminderDraftInput, ReplyDraftInput } from "./types";

export const useDraftReminder = createMutation(
  ({ installmentId, input }: { installmentId: string; input: ReminderDraftInput }) =>
    draftReminder(installmentId, input),
  { showErrorToast: false },
);

export const useDraftProducerMessage = createMutation(
  ({ productionOrderId }: { productionOrderId: string }) => draftProducerMessage(productionOrderId),
  { showErrorToast: false },
);

export const useDraftReply = createMutation(
  ({ conversationId, input }: { conversationId: string; input: ReplyDraftInput }) =>
    draftReply(conversationId, input),
  { showErrorToast: false },
);

export const useSummarizeChat = createMutation(
  ({ conversationId }: { conversationId: string }) => summarizeChat(conversationId),
  { showErrorToast: false },
);

/** Mở hội thoại mới: danh sách hội thoại đổi. */
export const useStartConversation = createMutation(() => startConversation(), {
  invalidate: [assistantKeys.conversations()],
  showErrorToast: false,
});

/** Đổi sau mỗi câu trả lời (hỏi thường hay stream): lịch sử và danh sách hội thoại. */
const ANSWER_INVALIDATES = [assistantKeys.conversations(), assistantKeys.transcripts()] as const;

/** Làm mới như `useAskQuestion` cho câu trả lời đến qua stream (đi ngoài mutation). */
export function invalidateAfterAnswer(queryClient: QueryClient): Promise<void[]> {
  return Promise.all(
    ANSWER_INVALIDATES.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/**
 * Hỏi thường (không stream). `idempotencyKey` do màn giữ (`createIdempotencyAttempt`): bấm lại sau lỗi dùng lại key.
 * Lỗi hiện trong khung chat, không toast. Lịch sử và danh sách hội thoại đổi sau mỗi câu trả lời.
 */
export const useAskQuestion = createMutation(
  ({
    conversationId,
    input,
    idempotencyKey,
  }: {
    conversationId: string;
    input: AskInput;
    idempotencyKey?: string;
  }) => askQuestion(conversationId, input, idempotencyKey),
  {
    invalidate: ANSWER_INVALIDATES,
    showErrorToast: false,
  },
);

export const useRateAnswer = createMutation(
  ({
    conversationId,
    messageId,
    input,
  }: {
    conversationId: string;
    messageId: string;
    input: FeedbackInput;
  }) => rateAnswer(conversationId, messageId, input),
  // Lịch sử hiện đánh giá mới nhất của người hỏi; trang quản trị "Câu trả lời bị chấm" có thêm / đổi một dòng
  {
    invalidate: [assistantKeys.transcripts(), assistantKeys.markedAnswersAll()],
    showErrorToast: false,
  },
);
