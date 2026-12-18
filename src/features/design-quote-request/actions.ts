/**
 * Việc "Mở chat" và "Lập báo giá" từ một yêu cầu báo giá. Điều hướng đi qua `navigate` do màn truyền vào để test được.
 */

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_READ_SCOPE_LABELS } from "@/constants/labels-chat";

import { findConversationAbout } from "@/lib/references/chat-lookup";

import { toast } from "@/components/shared/Toast";

import { quoteBlocker } from "./lifecycle";

import type { ProjectQuoteRequest } from "./types";

export type Navigate = (href: string) => void;

/**
 * Có hội thoại → vào chat; không → báo, không tự mở hội thoại mới. BE chỉ trả hội thoại người gọi đọc được (§C-C), nên
 * rỗng không có nghĩa khách chưa có hội thoại — câu chung của §E3 "Không có hội thoại bạn xem được".
 */
export async function openChatAbout(row: ProjectQuoteRequest, navigate: Navigate): Promise<void> {
  // Thẻ yêu cầu báo giá dự án gắn vào hội thoại về dự án (BE `DocumentCards`).
  const conversationId = await findConversationAbout("DESIGN_PROJECT", row.projectId);
  if (conversationId) {
    navigate(ADMIN_ROUTES.chat.detail(conversationId));
    return;
  }
  toast.info(CHAT_READ_SCOPE_LABELS.noneReadable);
}

/**
 * "Chốt yêu cầu": mở màn chốt yêu cầu xin giá từ yêu cầu của khách (HOP-DONG-API §2.4–2.5); đã chốt → mở yêu cầu xin giá
 * đó. Báo giá lập sau, từ yêu cầu đã có giá.
 */
export async function startQuoteFromRequest(
  row: ProjectQuoteRequest,
  navigate: Navigate,
): Promise<void> {
  if (row.pricingRequest) {
    navigate(ADMIN_ROUTES.pricingRequests.detail(row.pricingRequest.id));
    return;
  }
  const blocker = quoteBlocker(row);
  if (blocker) throw new Error(blocker);
  navigate(ADMIN_ROUTES.pricingRequests.create({ quoteRequestId: row.id }));
}
