/**
 * Chat bell entries of the mock inbox (CHAT-HOP-DONG D10 B1–B12; only USE_MOCK=true), built from the chat mock state
 * when a user's inbox is first read. Titles are the D10 texts with the customer CODE, never the name (F29); category
 * CHAT (SLA alerts CHAT_SLA); links `/admin/chat/{id}`, or `/admin/chat/requests/{id}` for the person asked.
 */

import { CHAT_INTERNAL_REQUEST_PERMISSIONS, CHAT_PERMISSIONS } from "@/constants/permissions";
import { ADMIN_ROUTES } from "@/constants/routes";

import {
  chatPeople,
  chatState,
  firstResponseOverdue,
  isEndedStatus,
  resolutionOverdue,
} from "./mock-chat-store";
import { mockActorId } from "./mock-display-names";
import { mockGrantsOf } from "./mock-user-grants";

import type { Notification } from "@/features/notification/types";
import type { MockConversation } from "./mock-chat-seed";

const DAY = 86_400_000;

interface Notice {
  category: "CHAT" | "CHAT_SLA";
  severity: "INFO" | "WARN";
  title: string;
  link: string;
  sourceType: string;
  sourceId: string;
  at: string;
}

/** The D10 titles (`inbox.chat.*` vi). */
const T = {
  given: (code: string) => `Hội thoại mới được giao cho bạn (khách ${code})`,
  customerWrote: (code: string) => `Khách ${code} vừa nhắn, đang chờ bạn trả lời`,
  escalated: (code: string) => `Hội thoại được chuyển cho bạn xử lý (khách ${code})`,
  escalationReturned: (code: string) => `Quản lý đã xử lý hội thoại chuyển cấp (khách ${code})`,
  ireq: (asker: string, code: string) => `${asker} hỏi bạn về khách ${code}`,
  ireqAnswered: (who: string, code: string) => `${who} đã trả lời câu hỏi nội bộ (khách ${code})`,
  ireqWithdrawn: () => "Câu hỏi nội bộ đã được rút",
  mention: (who: string, code: string) => `${who} nhắc bạn trong ghi chú nội bộ (khách ${code})`,
  snooze: (code: string) => `Đến giờ nhắc: hội thoại với khách ${code}`,
  merged: (code: string) => `Hội thoại của bạn đã được gộp vào hội thoại khác (khách ${code})`,
  firstLate: (code: string) => `Hội thoại trễ hạn phản hồi đầu (khách ${code})`,
  resolutionLate: (code: string) => `Hội thoại trễ hạn giải quyết (khách ${code})`,
  reopened: (code: string) => `Khách ${code} mở lại hội thoại`,
};

const codeOf = (c: MockConversation | undefined) =>
  chatState().customers.find((x) => x.id === c?.customerId)?.code ?? "—";

/** Bell entries of one demo account (`USER-…`), newest first. */
export async function chatNoticesFor(userId: string, now = Date.now()): Promise<Notification[]> {
  const grants = mockGrantsOf(userId);
  const readsChat = grants.has(CHAT_PERMISSIONS.read);
  if (!readsChat && !grants.has(CHAT_INTERNAL_REQUEST_PERMISSIONS.read)) return [];
  const me = mockActorId(userId);
  const supervisor =
    grants.has(CHAT_PERMISSIONS.supervise) && grants.has(CHAT_PERMISSIONS.superviseRead);
  const people = await chatPeople();
  const name = (id: string | null) => (id ? (people.get(id)?.name ?? "") : "");
  const state = chatState();
  const byId = new Map(state.conversations.map((c) => [c.id, c]));
  const notices: Notice[] = [];
  const conv = (c: MockConversation, title: string, at: string, extra: Partial<Notice> = {}) =>
    notices.push({
      category: "CHAT",
      severity: "INFO",
      title,
      link: ADMIN_ROUTES.chat.detail(c.id),
      sourceType: "CHAT_CONVERSATION",
      sourceId: c.id,
      at,
      ...extra,
    });

  if (readsChat) {
    for (const e of state.events) {
      const c = byId.get(e.conversationId);
      if (!c) continue;
      const code = codeOf(c);
      // B1: given to me by someone else (routing, assignment, transfer)
      if (
        (e.type === "ASSIGNED" || e.type === "TRANSFERRED") &&
        e.targetUserId === me &&
        e.actorId !== me
      )
        conv(c, T.given(code), e.at);
      if (e.type === "STATUS_CHANGED") {
        // B3: escalated to me; B4: a supervisor took it out of ESCALATED, I am the agent
        if (e.to === "ESCALATED" && e.targetUserId === me)
          conv(c, T.escalated(code), e.at, { severity: "WARN" });
        if (e.from === "ESCALATED" && e.actorId !== me && c.assignedAgentId === me)
          conv(c, T.escalationReturned(code), e.at);
        // B12: the customer reopened it and it is mine
        if (e.to === "REOPENED" && e.actorId === null && c.assignedAgentId === me)
          conv(c, T.reopened(code), e.at);
      }
      // B9: my snooze came due
      if (e.type === "UNSNOOZED" && e.detail?.reason === "DUE" && c.assignedAgentId === me)
        conv(c, T.snooze(code), e.at);
      // B10: my conversation was merged by someone else into one that is not mine
      if (e.type === "MERGED" && e.detail && "into" in e.detail && c.assignedAgentId === me) {
        const target = byId.get(String(e.detail.into));
        if (e.actorId !== me && target?.assignedAgentId !== me) conv(c, T.merged(code), e.at);
      }
    }
    for (const c of state.conversations) {
      const code = codeOf(c);
      // B2: the customer wrote and waits for me (the mock has no presence: always "not online")
      if (c.assignedAgentId === me && c.awaitingReplySince && !isEndedStatus(c.status))
        conv(c, T.customerWrote(code), c.awaitingReplySince);
      // B11: late, to supervisors and the agent
      if (c.assignedAgentId === me || supervisor) {
        const late = { category: "CHAT_SLA" as const, severity: "WARN" as const };
        if (firstResponseOverdue(c, now))
          conv(c, T.firstLate(code), c.firstResponseDueAt ?? c.createdAt, late);
        else if (resolutionOverdue(c, now))
          conv(c, T.resolutionLate(code), c.resolutionDueAt ?? c.createdAt, late);
      }
    }
    // B8: a colleague mentioned me in a note
    for (const m of state.messages) {
      const c = byId.get(m.conversationId);
      if (c && m.kind === "INTERNAL_NOTE" && m.mentions.includes(me) && m.senderId !== me)
        conv(c, T.mention(name(m.senderId), codeOf(c)), m.sentAt);
    }
  }
  for (const r of state.internalRequests) {
    const c = byId.get(r.conversationId);
    const code = codeOf(c);
    const request = (title: string, at: string) =>
      notices.push({
        category: "CHAT",
        severity: "INFO",
        title,
        link: ADMIN_ROUTES.chat.requests.detail(r.id),
        sourceType: "CHAT_INTERNAL_REQUEST",
        sourceId: r.id,
        at,
      });
    // B5 / B7 to the person asked; B6 to the asker
    if (r.assigneeId === me) request(T.ireq(name(r.askedBy), code), r.askedAt);
    if (r.assigneeId === me && r.status === "WITHDRAWN" && r.withdrawnAt)
      request(T.ireqWithdrawn(), r.withdrawnAt);
    if (r.askedBy === me && r.status === "ANSWERED" && r.answeredAt && c && readsChat)
      conv(c, T.ireqAnswered(name(r.assigneeId), code), r.answeredAt);
  }
  return notices
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((n) => ({
      id: crypto.randomUUID(),
      category: n.category,
      severity: n.severity,
      title: n.title,
      body: null,
      link: n.link,
      sourceType: n.sourceType,
      sourceId: n.sourceId,
      createdAt: n.at,
      readAt: null,
      read: now - Date.parse(n.at) > DAY,
    }));
}
