import {
  CHAT_CARD_LABELS,
  CHAT_PERMISSIONS,
  QUOTE_STATUS_LABELS,
  SALES_CONTRACT_STATUS_LABELS,
} from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { chatStatusWord } from "./inbox-view";
import { inCharge } from "./lifecycle";

import type { PermissionCode } from "@/lib/auth";
import type { ChatConversation, ChatMessage } from "./schemas";

export function conversationProjectName(conversation: Pick<ChatConversation, "project">) {
  return conversation.project ? conversation.project.name || L.unknown : L.general;
}
export function latestProjectStatus(latest: ChatConversation["latestStatus"]) {
  if (!latest) return null;
  const labels: Readonly<Record<string, string>> =
    latest.cardKind === "QUOTE"
      ? QUOTE_STATUS_LABELS
      : latest.cardKind === "CONTRACT"
        ? SALES_CONTRACT_STATUS_LABELS
        : latest.cardKind === "QUOTE_REQUEST"
          ? L.requestStates
          : {};
  // A status no table knows reads as what the card is (a transfer card, a sample round), never "Chưa rõ trạng thái"
  // (vòng kiểm 3 S7): the row says what waits, and says nothing rather than something empty.
  const known = latest.status ? (labels[latest.status] ?? chatStatusWord(latest.status)) : null;
  const status = known ?? CHAT_CARD_LABELS[latest.cardKind] ?? "";
  const line = [latest.number, status].filter(Boolean).join(" · ");
  return line === "" ? null : line;
}
/**
 * Whoever steers the conversation may move a customer's message to a project: its assignee or a chat supervisor — the
 * same rule as BE `ChatMessageMoves.move` (`Conversation.steers`, flow audit round 2 BO (d)). UI-only; BE rechecks the
 * assignee / supervisor and the source state on every write.
 */
export function mayMoveCustomerMessage(
  conversation: ChatConversation | undefined,
  message: ChatMessage,
  meId: string | null,
  can: (code: PermissionCode) => boolean,
) {
  return (
    !!conversation &&
    !!meId &&
    inCharge(conversation, meId, can) &&
    can(CHAT_PERMISSIONS.update) &&
    conversation.status !== "CLOSED" &&
    !conversation.mergedIntoId &&
    message.senderType === "CUSTOMER" &&
    !message.deleted &&
    !message.card &&
    (message.kind === "TEXT" || message.kind === "ATTACHMENT")
  );
}
