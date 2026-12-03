/**
 * Chat workspace mutations (CHAT-HOP-DONG §4.4). Invalidation map:
 * - status / escalate / take over / merge / snooze / reopen / ask / withdraw → `chatKeys.all` (the conversation, every
 *   list page, the scope counts, the log and the conversation's internal questions all move together);
 * - answering a question (the consultee, who may not read conversations) → the consultee side and the counts only.
 * Errors are shown by the screen (BE messages are Vietnamese); success toasts come from here.
 */

import {
  CHAT_ASK_INTERNAL_LABELS,
  CHAT_ESCALATE_LABELS,
  CHAT_INTERNAL_REQUEST_LABELS,
  CHAT_MERGE_LABELS,
  CHAT_SNOOZE_LABELS,
  CHAT_TAKE_OVER_LABELS,
} from "@/constants/labels-chat-actions";
import { createMutation } from "@/lib/api/query-factory";

import { changeStatus } from "./api";
import { answerInternalRequest } from "./api-requests";
import { assignConversation } from "./api-tools";
import {
  askInternal,
  mergeConversation,
  reopenConversation,
  snoozeConversation,
  unsnoozeConversation,
  withdrawInternal,
} from "./api-workspace";
import { chatKeys } from "./keys";

const base = { invalidate: [chatKeys.all], showErrorToast: false } as const;

export const useEscalate = createMutation(changeStatus, {
  ...base,
  successMessage: CHAT_ESCALATE_LABELS.done,
});
/** D6.3 "Tiếp quản": the existing assignment with the caller's own id. */
export const useTakeOver = createMutation(assignConversation, {
  ...base,
  successMessage: CHAT_TAKE_OVER_LABELS.done,
});
export const useAskInternal = createMutation(askInternal, {
  ...base,
  successMessage: CHAT_ASK_INTERNAL_LABELS.done,
});
export const useWithdrawInternal = createMutation(withdrawInternal, {
  ...base,
  successMessage: CHAT_INTERNAL_REQUEST_LABELS.withdrawDone,
});
export const useMergeConversation = createMutation(mergeConversation, {
  ...base,
  successMessage: CHAT_MERGE_LABELS.done,
});
export const useSnooze = createMutation(snoozeConversation, {
  ...base,
  successMessage: CHAT_SNOOZE_LABELS.done,
});
export const useUnsnooze = createMutation(unsnoozeConversation, {
  ...base,
  successMessage: CHAT_SNOOZE_LABELS.undone,
});
export const useReopen = createMutation(reopenConversation, base);
export const useAnswerInternalRequest = createMutation(answerInternalRequest, {
  invalidate: [chatKeys.requests(), chatKeys.counts()],
  showErrorToast: false,
  successMessage: CHAT_INTERNAL_REQUEST_LABELS.answerDone,
});
