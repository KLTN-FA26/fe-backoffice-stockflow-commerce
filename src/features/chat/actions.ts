/**
 * Action-gating of the chat workspace (CHAT-HOP-DONG §4.4): `allowedActions(conversation, me, can)` is the ONE place
 * that decides which button, menu item and composer mode the viewer gets. It prefers the BE's per-viewer `can*` flags
 * and falls back to the rules of `lifecycle.ts` when they are absent (a realtime row, an older BE).
 * UI-only — Backend phải re-check (chat-conversations:UPDATE, CHAT_NOT_ASSIGNEE, CHAT_TRANSITION_NOT_ALLOWED,
 * CHAT_MERGE_NOT_ALLOWED, CHAT_SNOOZE_NOT_ALLOWED).
 */

import { CHAT_PERMISSIONS } from "@/constants";

import {
  answers,
  inCharge,
  isEnded,
  isMerged,
  isSupervisor,
  MANUAL_TARGETS,
  SNOOZABLE,
} from "./lifecycle";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ViewerFields } from "./lifecycle";

type Can = (code: PermissionCode) => boolean;

export interface ConversationActions {
  claim: boolean;
  takeOver: boolean;
  reply: boolean;
  note: boolean;
  /** S13: attach a document of the customer — no in-charge check, even when ended. */
  attach: boolean;
  transfer: boolean;
  assign: boolean;
  resolve: boolean;
  waitCustomer: boolean;
  /** "Tiếp tục trao đổi" (back to ACTIVE). */
  resume: boolean;
  askInternal: boolean;
  escalate: boolean;
  snooze: boolean;
  unsnooze: boolean;
  merge: boolean;
  reopen: boolean;
}

export const NO_ACTIONS: ConversationActions = {
  claim: false,
  takeOver: false,
  reply: false,
  note: false,
  attach: false,
  transfer: false,
  assign: false,
  resolve: false,
  waitCustomer: false,
  resume: false,
  askInternal: false,
  escalate: false,
  snooze: false,
  unsnooze: false,
  merge: false,
  reopen: false,
};

const flag = (value: boolean | null | undefined, fallback: () => boolean) =>
  typeof value === "boolean" ? value : fallback();

/** What the viewer may do on this conversation now (§4.4). A merged source offers nothing: work goes on in the target. */
export function allowedActions(
  conversation: ViewerFields,
  meId: string | null | undefined,
  can: Can,
): ConversationActions {
  if (!can(CHAT_PERMISSIONS.update) || isMerged(conversation)) return NO_ACTIONS;
  const { status, assignedAgentId } = conversation;
  const ended = isEnded(status);
  const mine = !!meId && assignedAgentId === meId;
  const steers = inCharge(conversation, meId, can);
  const reply = answers(conversation, meId, can);
  // BE-19: `nextStatuses` is already filtered for the caller once the BE sends the viewer flags
  const moves =
    typeof conversation.canReply === "boolean" || steers
      ? conversation.nextStatuses.filter((target) => MANUAL_TARGETS.includes(target))
      : [];
  const handOver = flag(conversation.canAssign, () =>
    assignedAgentId ? steers : isSupervisor(can),
  );
  return {
    claim: flag(
      conversation.canClaim,
      () => (status === "NEW" || status === "QUEUED") && !assignedAgentId,
    ),
    takeOver: flag(
      conversation.canTakeOver,
      () => isSupervisor(can) && !ended && !reply && !mine && !!assignedAgentId,
    ),
    reply,
    // 16 BR-07: any staff member may write an internal note at any time
    note: true,
    attach: true,
    assign: !ended && !assignedAgentId && handOver,
    transfer: !ended && !!assignedAgentId && handOver,
    resolve: moves.includes("RESOLVED"),
    waitCustomer: moves.includes("WAITING_ON_CUSTOMER"),
    resume: moves.includes("ACTIVE"),
    askInternal: flag(conversation.canAskInternal, () => !ended && steers),
    escalate: moves.includes("ESCALATED"),
    snooze: flag(
      conversation.canSnooze,
      () => mine && SNOOZABLE.includes(status) && !conversation.snoozedUntil,
    ),
    unsnooze: conversation.snoozedByMe ?? (!!conversation.snoozedUntil && mine),
    merge: flag(conversation.canMerge, () => !ended && steers),
    // D9 (O7): inside the window the same conversation; past it, or CLOSED, a continuation
    reopen: flag(conversation.canReopen, () => ended && steers),
  };
}

/** Why the composer offers no reply; `null` when the viewer may reply. */
export function replyBlockedReason(
  conversation: ViewerFields,
  meId: string | null | undefined,
  can: Can,
): "takeOver" | "claim" | "notYours" | "ended" | null {
  if (answers(conversation, meId, can)) return null;
  if (isEnded(conversation.status) || isMerged(conversation)) return "ended";
  if (allowedActions(conversation, meId, can).takeOver) return "takeOver";
  if (!conversation.assignedAgentId) return "claim";
  return "notYours";
}
