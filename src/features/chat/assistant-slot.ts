/**
 * Chat — chỗ cắm cho "Soạn trả lời" / "Tóm tắt" của trợ lý (kế hoạch v2 FE-5; contract trợ lý §1.2, §1.3). Feature không
 * import chéo nhau nên màn hội thoại chỉ đưa ra một khe tuỳ chọn; chỗ ghép
 * (`components/backoffice/ChatConversationWithAssistant`) vẽ khối. Không truyền khe → màn hội thoại y như trước.
 */

import type { ReactNode } from "react";

export interface ChatAssistantSlotProps {
  conversationId: string;
  /** Người xem đang được trả lời khách (ô soạn có chế độ `reply`). */
  canInsert: boolean;
  /** Chèn chữ vào ô trả lời khách (không tự gửi). */
  onInsert: (text: string) => void;
}

export type ChatAssistantSlot = (props: ChatAssistantSlotProps) => ReactNode;

export interface ChatConversationScreenProps {
  id: string;
  /** Khe "Soạn trả lời" / "Tóm tắt" của trợ lý (kế hoạch v2 FE-5); không truyền → màn như cũ. */
  assistantSlot?: ChatAssistantSlot;
}

/**
 * Yêu cầu chèn chữ vào ô trả lời của `Composer` (kế hoạch v2 §1b "Đưa vào ô nhập"): mỗi `id` mới chèn một lần, cùng `id`
 * không chèn lại.
 */
export interface ComposerInsertRequest {
  id: string;
  text: string;
}
