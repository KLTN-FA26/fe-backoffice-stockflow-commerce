/**
 * Vòng đời hội thoại — chép bảng BE `ConversationStatus.MOVES` (docs 16 §5) gồm cả các bước của hệ thống về QUEUED
 * (BR-S08, F32) và bước đóng do gộp (CHAT-HOP-DONG D7). Nút nào hiện do `allowedActions` (`actions.ts`) quyết định
 * dựa trên các luật ở đây.
 * UI-only — Backend phải re-check (chat-conversations:UPDATE, CHAT_NOT_ASSIGNEE, CHAT_TRANSITION_NOT_ALLOWED,
 * CHAT_MERGE_NOT_ALLOWED, CHAT_SNOOZE_NOT_ALLOWED).
 */

import { CHAT_ENDED_STATUSES, CHAT_PERMISSIONS } from "@/constants";

import type { ChatConversationStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ChatConversation } from "./schemas";

/**
 * docs 16 §5 + BE `ConversationStatus.MOVES`. Every open state also moves to QUEUED (the system's requeue when the
 * agent's account stops working, BR-S08) and to CLOSED (a merge, D7: `closesByMerge()`, flagged by `merged_into_id`).
 * CLOSED is terminal.
 */
export const CONVERSATION_TRANSITIONS: Readonly<
  Record<ChatConversationStatus, readonly ChatConversationStatus[]>
> = {
  NEW: ["QUEUED", "ASSIGNED", "CLOSED"],
  QUEUED: ["ASSIGNED", "CLOSED"],
  ASSIGNED: ["ACTIVE", "QUEUED", "CLOSED"],
  ACTIVE: [
    "WAITING_ON_CUSTOMER",
    "WAITING_ON_INTERNAL",
    "ESCALATED",
    "RESOLVED",
    "QUEUED",
    "CLOSED",
  ],
  // D5: a customer message brings WAITING_ON_* back to ACTIVE
  WAITING_ON_CUSTOMER: ["ACTIVE", "AUTO_CLOSED", "QUEUED", "CLOSED"],
  WAITING_ON_INTERNAL: ["ACTIVE", "QUEUED", "CLOSED"],
  ESCALATED: ["ACTIVE", "RESOLVED", "QUEUED", "CLOSED"],
  // D9: the customer, or Sales inside the reopen window, reopen; the window passing closes for good
  RESOLVED: ["REOPENED", "CLOSED"],
  REOPENED: ["ACTIVE", "QUEUED", "CLOSED"],
  AUTO_CLOSED: ["REOPENED", "CLOSED"],
  CLOSED: [],
};

/** S12: only these targets are moved by hand (BE `Conversation.askedForByHand`). */
export const MANUAL_TARGETS: readonly ChatConversationStatus[] = [
  "ACTIVE",
  "WAITING_ON_CUSTOMER",
  "WAITING_ON_INTERNAL",
  "ESCALATED",
  "RESOLVED",
];

/** D8: the states a snooze is allowed in (`ck_conversation_snooze`): open and with an agent. */
export const SNOOZABLE: readonly ChatConversationStatus[] = [
  "ASSIGNED",
  "ACTIVE",
  "WAITING_ON_CUSTOMER",
  "WAITING_ON_INTERNAL",
  "ESCALATED",
  "REOPENED",
];

export function isEnded(status: ChatConversationStatus): boolean {
  return (CHAT_ENDED_STATUSES as readonly string[]).includes(status);
}

/** A merged source (D1 derived status "Đã gộp vào hội thoại khác"). */
export const isMerged = (conversation: Pick<ChatConversation, "mergedIntoId">): boolean =>
  !!conversation.mergedIntoId;

type Can = (code: PermissionCode) => boolean;

/** F31: a chat supervisor holds `chat-supervision:UPDATE` AND `:READ` (BE `ChatCallers.supervisor`). */
export const isSupervisor = (can: Can): boolean =>
  can(CHAT_PERMISSIONS.supervise) && can(CHAT_PERMISSIONS.superviseRead);

/** Today's BE `inCharge`, now `steers` (D6.3): the assigned agent or a supervisor — status moves, hand-over, merge. */
export function inCharge(
  conversation: Pick<ChatConversation, "assignedAgentId">,
  meId: string | null | undefined,
  can: Can,
): boolean {
  return isSupervisor(can) || (!!meId && conversation.assignedAgentId === meId);
}

export type ViewerFields = Pick<
  ChatConversation,
  | "status"
  | "nextStatuses"
  | "assignedAgentId"
  | "escalatedToId"
  | "mergedIntoId"
  | "snoozedUntil"
  | "snoozedByMe"
  | "canReply"
  | "canClaim"
  | "canAssign"
  | "canSnooze"
  | "canMerge"
  | "canReopen"
  | "canTakeOver"
  | "canAskInternal"
>;

/**
 * D6.3 `answers` (16 BR-12 as written, O5): the assigned agent answers; a supervisor answers only an escalation aimed
 * at them (or without a target: legacy rows) or a conversation without an agent. Otherwise "Tiếp quản" first.
 */
export function answers(conversation: ViewerFields, meId: string | null | undefined, can: Can) {
  if (typeof conversation.canReply === "boolean") return conversation.canReply;
  if (isEnded(conversation.status) || isMerged(conversation)) return false;
  if (meId && conversation.assignedAgentId === meId) return true;
  if (!isSupervisor(can)) return false;
  const escalatedToMe =
    conversation.status === "ESCALATED" &&
    (!conversation.escalatedToId || conversation.escalatedToId === meId);
  return escalatedToMe || !conversation.assignedAgentId;
}

/** BE-6: số còn phải thu của một đợt; chỉ khi BE chưa gửi `outstanding` mới tự tính từ amount − paidAmount. */
export function owedOf(item: {
  amount: number;
  paidAmount: number;
  reducedAmount?: number | null;
  outstanding?: number | null;
}): number {
  return item.outstanding ?? item.amount - item.paidAmount - (item.reducedAmount ?? 0);
}
