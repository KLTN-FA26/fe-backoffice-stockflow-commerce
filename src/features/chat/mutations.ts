/**
 * Chat — mutations. Mọi thao tác → tải lại `chatKeys.all` (hộp thư + hội thoại + tin). Tạo báo giá từ thẻ
 * (`CREATE_QUOTE`) còn tạo báo giá nháp → thêm root `quotes`. Toast lỗi do màn hình (message BE tiếng Việt).
 */

import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { CHAT_READ_SCOPE_LABELS } from "@/constants/labels-chat";
import { CHAT_DEAL_ERROR_MESSAGES } from "@/constants/labels-chat-deal";
import { CHAT_MESSAGE_BY_CODE } from "@/constants/labels-chat-actions";
import { SALES_OWNER_ERROR_CODES } from "@/constants/sales-owner";
import { fileTooLargeMessage } from "@/constants/upload-limits";
import { ApiError } from "@/lib/api/error";
import { isStaleApiError, serverErrorMessage } from "@/lib/api/error-message";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { createMutation } from "@/lib/api/query-factory";
import { salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";

import {
  changeStatus,
  claimConversation,
  markRead,
  openConversation,
  sendAttachment,
  sendNote,
  sendText,
} from "./api";
import { sendTransferDetails, staffCardAction } from "./api-cards";
import { tagMessageDeal } from "./api-deals";
import {
  assignConversation,
  attachContext,
  createCannedResponse,
  deleteCannedResponse,
  previewCannedResponse,
  updateCannedResponse,
} from "./api-tools";
import { updateInboxMessage } from "./inbox-message-cache";
import { chatKeys } from "./queries";

import type { ChatMessage } from "./schemas";

const base = { invalidate: [chatKeys.all], showErrorToast: false } as const;

/** Update immediately on the send response, including when the socket is disconnected. */
function createSendMutation<TInput>(
  send: (input: TInput) => Promise<ChatMessage>,
  config: { successMessage?: string } = {},
) {
  const useSend = createMutation(send, { ...base, ...config });
  return function useSendMessage(options?: Parameters<typeof useSend>[0]) {
    const client = useQueryClient();
    return useSend({
      ...options,
      onSuccess: (message, variables, ...rest) => {
        updateInboxMessage(client, message, true);
        options?.onSuccess?.(message, variables, ...rest);
      },
    });
  };
}

export const useSendText = createSendMutation(sendText);
export const useSendNote = createSendMutation(sendNote);
export const useSendAttachment = createSendMutation(sendAttachment);
export const useMarkRead = createMutation(markRead, base);
/** Chat by deal §4 "Gắn vào deal": the thread, its deal pages and the deal counts all refresh (`chatKeys.all`). */
export const useTagMessageDeal = createMutation(tagMessageDeal, base);
export const useClaimConversation = createMutation(claimConversation, {
  ...base,
  successMessage: "Đã nhận hội thoại.",
});
export const useChangeStatus = createMutation(changeStatus, {
  ...base,
  successMessage: "Đã đổi trạng thái hội thoại.",
});
export const useStaffCardAction = createMutation(staffCardAction, {
  ...base,
  invalidate: [chatKeys.all, QUERY_ROOTS.quotes],
});
export const useSendTransferDetails = createSendMutation(sendTransferDetails, {
  successMessage: "Đã gửi thông tin chuyển khoản.",
});

export const useAssignConversation = createMutation(assignConversation, {
  ...base,
  successMessage: "Đã chuyển hội thoại.",
});
export const useAttachContext = createMutation(attachContext, {
  ...base,
  successMessage: "Đã gắn chứng từ vào hội thoại.",
});
/** Sale mở hội thoại với khách → tải lại hộp thư; màn gọi dùng `data.id` để chuyển tới hội thoại. */
export const useOpenConversation = createMutation(openConversation, base);

const cannedBase = { invalidate: [chatKeys.cannedAll()], showErrorToast: false } as const;
export const useCreateCannedResponse = createMutation(createCannedResponse, {
  ...cannedBase,
  successMessage: "Đã thêm câu trả lời mẫu.",
});
export const useUpdateCannedResponse = createMutation(updateCannedResponse, {
  ...cannedBase,
  successMessage: "Đã lưu câu trả lời mẫu.",
});
export const useDeleteCannedResponse = createMutation(deleteCannedResponse, {
  ...cannedBase,
  successMessage: "Đã xoá câu trả lời mẫu.",
});

/** Chỉ đọc câu mẫu đã điền biến (BE không đổi gì) → không tải lại gì. */
export const usePreviewCanned = createMutation(previewCannedResponse, {
  invalidate: [],
  showErrorToast: false,
});

/**
 * C-2 (QUYET-DINH A2): hội thoại người xem không (còn) đọc được BE trả 404 `CHAT_CONVERSATION_NOT_FOUND`, y như một id không
 * tồn tại — màn không thử lại được, chỉ đưa về hộp thư.
 */
export function isConversationGone(error: unknown): boolean {
  // BE (feat/chat-overhaul): without `chat-conversations` permission the answer is 403, not 404 — same notice
  return error instanceof ApiError && (error.status === 404 || error.status === 403);
}

/** HOP-DONG-API-1 §B3: người được nhắc không đọc được hội thoại (409, `details.userIds`). */
export const CHAT_MENTION_NOT_READER = "CHAT_MENTION_NOT_READER";
const mentionNotReaderDetails = z.object({ userIds: z.array(z.string()) });

/**
 * WF-02: lỗi chat của BE đã là tiếng Việt (PR #365) → hiện nguyên văn. 413 (BFF hoặc BE) chỉ đến từ file đính kèm →
 * nói rõ giới hạn thay cho câu chung "Không thể hoàn tất yêu cầu." của BFF.
 */
export function chatErrorMessage(error: unknown, ownerName?: string | null): string {
  // BR-S05 / BR-S12: khách có Sale phụ trách khác (mở hội thoại, nhận hội thoại) → câu nêu người phụ trách.
  const owned = salesOwnerErrorMessage(error, ownerName);
  if (owned) return owned;
  return serverErrorMessage(error, {
    ...CHAT_MESSAGE_BY_CODE,
    ...CHAT_DEAL_ERROR_MESSAGES,
    PAYLOAD_TOO_LARGE: fileTooLargeMessage("chatAttachment"),
    CHAT_NOT_ASSIGNEE: "Chỉ người phụ trách hội thoại hoặc người giám sát chat làm được việc này.",
    DESIGN_QUOTE_REQUEST_CLOSED:
      "Yêu cầu báo giá này đã đóng, không lập báo giá từ thẻ này được nữa.",
  });
}

/**
 * C-5: 409 `CHAT_MENTION_NOT_READER` — `details.userIds` là những người được nhắc không đọc được hội thoại (không lưu
 * ghi chú). Lỗi khác → `null`.
 */
export function mentionNotReaderIds(error: unknown): string[] | null {
  if (!(error instanceof ApiError) || error.code !== CHAT_MENTION_NOT_READER) return null;
  const parsed = mentionNotReaderDetails.safeParse(error.details);
  return parsed.success ? parsed.data.userIds : [];
}

/** Câu nêu tên người không đọc được hội thoại (không biết tên → câu chung). */
export function mentionNotReaderMessage(names: readonly string[]): string {
  return CHAT_READ_SCOPE_LABELS.mentionNotReader(
    names.length > 0 ? names.join(", ") : CHAT_READ_SCOPE_LABELS.someone,
  );
}

/**
 * Lỗi cho biết hội thoại đã cũ (đổi người phụ trách, thẻ yêu cầu từng bản cũ) → tải lại hội thoại (ngoài các mã chung
 * OPTIMISTIC_LOCK, CONFLICT…).
 */
export const CHAT_RELOAD_CODES = [
  "CHAT_NOT_ASSIGNEE",
  // CHAT-HOP-DONG §3.5: a question already answered / withdrawn, a merge or snooze the conversation no longer allows
  "CHAT_INTERNAL_REQUEST_CLOSED",
  "CHAT_MERGE_NOT_ALLOWED",
  "CHAT_SNOOZE_NOT_ALLOWED",
  // Phòng thủ: BE chỉ trả mã này cho thẻ yêu cầu từng bản cũ (BE PR #560) — nút đã ẩn trên thẻ đó; thẻ dự án đã đóng
  // nhận CHAT_CARD_ACTION_NOT_ALLOWED. Gặp thì tải lại hội thoại.
  "DESIGN_QUOTE_REQUEST_CLOSED",
  // Người phụ trách khách đã đổi so với màn đang hiện (BR-S05, BR-S12).
  SALES_OWNER_ERROR_CODES.claimOnly,
  SALES_OWNER_ERROR_CODES.ownedByOther,
] as const;

/** Lỗi của một thao tác chat → câu hiện cho người dùng; đồng thời tải lại hội thoại khi dữ liệu đã cũ. */
export function useChatFailure(ownerName?: string | null): (error: unknown) => string {
  const queryClient = useQueryClient();
  return (error) => {
    if (isStaleApiError(error, CHAT_RELOAD_CODES)) {
      void queryClient.invalidateQueries({ queryKey: chatKeys.all });
    }
    return chatErrorMessage(error, ownerName);
  };
}
