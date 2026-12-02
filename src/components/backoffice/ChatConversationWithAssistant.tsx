"use client";

import { ChatAssistantTools } from "@/features/assistant/slots";
import { ChatConversationScreen } from "@/features/chat";

import type { ChatAssistantSlot } from "@/features/chat/assistant-slot";

/**
 * Chỗ ghép màn hội thoại với "Soạn trả lời" / "Tóm tắt" của trợ lý (kế hoạch v2 FE-5, contract trợ lý §1.2, §1.3). Hai
 * feature không import chéo nhau (feature-architecture.md), nên đây là nơi duy nhất biết cả hai. Khối tự ẩn khi cờ
 * `ASSISTANT_UI` tắt hoặc thiếu `chat-conversations:READ`.
 */
// `key`: nháp / tóm tắt gắn với một hội thoại — đổi hội thoại (cùng màn) thì bỏ kết quả cũ, không đưa nhầm vào ô nhập.
// Có tiền tố: khe đứng cạnh `MessageList key={id}` trong cùng khung, key trùng id hội thoại sẽ bị React báo trùng key.
const renderAssistant: ChatAssistantSlot = (props) => (
  <ChatAssistantTools key={`assistant-${props.conversationId}`} {...props} />
);

export function ChatConversationWithAssistant({ id }: { id: string }) {
  return <ChatConversationScreen id={id} assistantSlot={renderAssistant} />;
}
