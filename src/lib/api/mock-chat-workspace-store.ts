/**
 * Rules of the chat workspace for the mock (CHAT-HOP-DONG D4–D9, D12; only USE_MOCK=true): who answers and steers a
 * conversation (D6.3), the waiting derivation (D12.1), the log (D12.2), snoozes (D8), internal questions (D4), and the
 * staff-only fields of `ChatConversationView` (§3.4). Pure over the mock state of `mock-chat-store.ts`.
 */

import { CHAT_INTERNAL_REQUEST_PERMISSIONS, CHAT_PERMISSIONS } from "@/constants";

import { getMockStaffUsers } from "./mock-adapter";
import { mockActorId } from "./mock-display-names";
import { chatState, isEndedStatus, markerOf, messagesOf } from "./mock-chat-store";
import { MOCK_USER_GRANTS } from "./mock-user-grants";

import type { ChatConversationStatus } from "@/constants";
import type { MockChatEvent, MockConversation, MockInternalRequest } from "./mock-chat-seed";
import type { ChatCaller } from "./mock-chat-store";

const DAY = 86_400_000;
export const SNOOZE_MIN_MS = 5 * 60_000;
export const SNOOZE_MAX_MS = 30 * DAY;
/** D8: the states a snooze lives in (`ck_conversation_snooze`). */
export const SNOOZABLE: readonly ChatConversationStatus[] = [
  "ASSIGNED",
  "ACTIVE",
  "WAITING_ON_CUSTOMER",
  "WAITING_ON_INTERNAL",
  "ESCALATED",
  "REOPENED",
];

/** F31: UPDATE and READ of `chat-supervision`. */
export const isSupervisor = (caller: ChatCaller) =>
  caller.can(CHAT_PERMISSIONS.supervise) && caller.can(CHAT_PERMISSIONS.superviseRead);

const iso = (now: number) => new Date(now).toISOString();
const merged = (c: MockConversation) => !!c.mergedIntoId;

/** D6.3 `steers` (today's `inCharge`): the assigned agent or a supervisor. */
export function steers(c: MockConversation, caller: ChatCaller): boolean {
  return isSupervisor(caller) || c.assignedAgentId === caller.id;
}

/**
 * D6.3 `answers` (16 BR-12, O5): the assigned agent; a supervisor only on an escalation aimed at them (or legacy, with
 * no target) or a conversation without an agent.
 */
export function answers(c: MockConversation, caller: ChatCaller): boolean {
  if (isEndedStatus(c.status) || merged(c)) return false;
  if (c.assignedAgentId === caller.id) return true;
  if (!isSupervisor(caller)) return false;
  const aimedAtMe = c.status === "ESCALATED" && (!c.escalatedToId || c.escalatedToId === caller.id);
  return aimedAtMe || c.assignedAgentId === null;
}

/* ── The log (D12.2) ─────────────────────────────────────────────────────────────────────── */

export function logEvent(
  c: MockConversation,
  type: string,
  actorId: string | null,
  extra: Partial<MockChatEvent> = {},
  now = Date.now(),
): MockChatEvent {
  const entry: MockChatEvent = {
    id: crypto.randomUUID(),
    conversationId: c.id,
    type,
    actorType: actorId ? "AGENT" : "SYSTEM",
    actorId,
    at: iso(now),
    from: null,
    to: null,
    contextId: null,
    targetUserId: null,
    note: null,
    detail: null,
    ...extra,
  };
  chatState().events.push(entry);
  return entry;
}

/** A status move, logged (STATUS_CHANGED) and stamped. */
export function moveStatus(
  c: MockConversation,
  to: ChatConversationStatus,
  actorId: string | null,
  now = Date.now(),
  extra: Partial<MockChatEvent> = {},
) {
  if (c.status === to) return;
  logEvent(c, "STATUS_CHANGED", actorId, { from: c.status, to, ...extra }, now);
  c.status = to;
  c.statusChangedAt = iso(now);
}

/* ── Snooze (D8) and internal questions (D4) ─────────────────────────────────────────────── */

export const snoozedNow = (c: MockConversation, now: number) =>
  !!c.snoozedUntil && Date.parse(c.snoozedUntil) > now;

export function clearSnooze(c: MockConversation, actorId: string | null, now = Date.now()) {
  if (!c.snoozedUntil) return;
  c.snoozedUntil = null;
  c.snoozedBy = null;
  logEvent(c, "UNSNOOZED", actorId, {}, now);
}

export const openRequestsOf = (conversationId: string): MockInternalRequest[] =>
  chatState()
    .internalRequests.filter((r) => r.conversationId === conversationId && r.status === "OPEN")
    .sort((a, b) => Date.parse(a.askedAt) - Date.parse(b.askedAt));

/** Resolving a conversation withdraws its open questions (D4, reason CONVERSATION_ENDED). */
export function withdrawOpenRequests(c: MockConversation, by: string | null, now = Date.now()) {
  for (const request of openRequestsOf(c.id)) {
    Object.assign(request, {
      status: "WITHDRAWN",
      withdrawnBy: by,
      withdrawnAt: iso(now),
      withdrawnReason: "CONVERSATION_ENDED",
    });
    logEvent(c, "INTERNAL_REQUEST_WITHDRAWN", by, { targetUserId: request.assigneeId }, now);
  }
}

/** The last open question closed: WAITING_ON_INTERNAL → ACTIVE (system). */
export function internalRequestsClosed(c: MockConversation, now = Date.now()) {
  if (c.status === "WAITING_ON_INTERNAL" && openRequestsOf(c.id).length === 0)
    moveStatus(c, "ACTIVE", null, now);
}

/* ── People holding a permission (supervisors, consultees) ───────────────────────────────── */

export interface StaffHolder {
  id: string;
  name: string;
  roles: string[];
}

/** Active staff accounts holding every code (mock grants are explicit per account). */
export async function staffHolding(...codes: string[]): Promise<StaffHolder[]> {
  return (await getMockStaffUsers())
    .filter((user) => user.active)
    .filter((user) => {
      const grants: readonly string[] = MOCK_USER_GRANTS[user.userId] ?? [];
      return codes.every((code) => grants.includes(code));
    })
    .map((user) => ({ id: mockActorId(user.userId), name: user.fullName, roles: [...user.roles] }));
}

export const consulteesNow = () => staffHolding(CHAT_INTERNAL_REQUEST_PERMISSIONS.update);
export const supervisorsNow = () =>
  staffHolding(CHAT_PERMISSIONS.supervise, CHAT_PERMISSIONS.superviseRead);

/* ── Derived fields of the view (§3.4) ───────────────────────────────────────────────────── */

type People = Map<string, { name: string }>;
type WaitingOn = "SALES_CLAIM" | "SALES" | "CUSTOMER" | "INTERNAL" | "SUPERVISOR" | "NONE";

/** D12.1 `waitingOn` / `waitingSince` / `waitingFor`. */
export function waitingOf(c: MockConversation, people: People) {
  const person = (id: string | null | undefined) =>
    id ? { userId: id, name: people.get(id)?.name ?? null } : null;
  const result = (on: WaitingOn, since: string | null | undefined, who: string | null = null) => ({
    waitingOn: on,
    waitingSince: since ?? null,
    waitingFor: person(who),
  });
  if (isEndedStatus(c.status) || merged(c)) return result("NONE", null);
  if (!c.assignedAgentId) return result("SALES_CLAIM", c.requeuedAt ?? c.createdAt);
  if (c.status === "ESCALATED")
    return result("SUPERVISOR", c.escalatedAt ?? c.statusChangedAt, c.escalatedToId ?? null);
  if (c.status === "WAITING_ON_INTERNAL") {
    const oldest = openRequestsOf(c.id)[0];
    return result("INTERNAL", oldest?.askedAt ?? c.statusChangedAt, oldest?.assigneeId ?? null);
  }
  if (c.awaitingReplySince || c.status === "ASSIGNED" || c.status === "REOPENED")
    return result("SALES", c.awaitingReplySince ?? c.createdAt, c.assignedAgentId);
  if (c.status === "WAITING_ON_CUSTOMER")
    return result("CUSTOMER", c.statusChangedAt ?? c.lastMessageAt);
  return result("NONE", null);
}

/** D12.5: a note mentioning the caller after their read marker. */
export function mentionedFor(c: MockConversation, callerId: string): boolean {
  const read = markerOf(c.id, callerId)?.seq ?? 0;
  return messagesOf(c.id).some(
    (m) => m.kind === "INTERNAL_NOTE" && m.seq > read && m.mentions.includes(callerId),
  );
}

/** The §3.4 fields; viewer flags only on the detail (BE-19: null in list rows). */
export function workspaceFields(
  c: MockConversation,
  caller: ChatCaller,
  people: People,
  detail: boolean,
  now: number,
) {
  const update = caller.can(CHAT_PERMISSIONS.update) && !merged(c);
  const ended = isEndedStatus(c.status);
  const mine = c.assignedAgentId === caller.id;
  const steering = update && steers(c, caller);
  const reply = update && answers(c, caller);
  const customer = chatState().customers.find((x) => x.id === c.customerId);
  const flags = detail
    ? {
        canReply: reply,
        canClaim:
          update && !ended && !c.assignedAgentId && (c.status === "NEW" || c.status === "QUEUED"),
        canAssign: update && !ended && (c.assignedAgentId ? steering : isSupervisor(caller)),
        canSnooze: update && mine && SNOOZABLE.includes(c.status) && !snoozedNow(c, now),
        // BE: always false — merging is no longer offered to staff (the endpoints stay for history).
        canMerge: false,
        canReopen: steering && ended,
        canTakeOver:
          update && isSupervisor(caller) && !ended && !reply && !!c.assignedAgentId && !mine,
        canAskInternal: steering && !ended,
      }
    : {};
  return {
    general: c.general ?? false,
    ...waitingOf(c, people),
    awaitingReplySince: c.awaitingReplySince ?? null,
    customerCode: customer?.code ?? null,
    escalatedToId: c.escalatedToId ?? null,
    escalatedToName: c.escalatedToId ? (people.get(c.escalatedToId)?.name ?? null) : null,
    escalatedAt: c.escalatedAt ?? null,
    snoozedUntil: snoozedNow(c, now) ? (c.snoozedUntil ?? null) : null,
    snoozedByMe: snoozedNow(c, now) && c.snoozedBy === caller.id,
    openInternalRequests: openRequestsOf(c.id).length,
    mergedIntoId: c.mergedIntoId ?? null,
    mergedFrom: detail
      ? chatState()
          .conversations.filter((x) => x.mergedIntoId === c.id)
          .sort(
            (a, b) => Date.parse(a.mergedAt ?? a.createdAt) - Date.parse(b.mergedAt ?? b.createdAt),
          )
          .map((x) => ({
            id: x.id,
            subject: x.subject,
            createdAt: x.createdAt,
            mergedAt: x.mergedAt ?? null,
            lastSeq: x.lastMessageSeq,
          }))
      : null,
    priority: !!c.requeuedAt && !c.assignedAgentId,
    mentioned: mentionedFor(c, caller.id),
    continuedFromId: c.continuedFromId ?? null,
    ...flags,
  };
}

/** The steering moves of the caller (BE-19): none unless they steer; out of ESCALATED only a supervisor. */
export function callerMayMove(c: MockConversation, caller: ChatCaller): boolean {
  if (merged(c) || !steers(c, caller)) return false;
  return c.status !== "ESCALATED" || isSupervisor(caller);
}
