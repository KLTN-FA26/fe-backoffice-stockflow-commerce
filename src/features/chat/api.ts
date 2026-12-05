/**
 * Chat phía nhân viên — API layer (BE `StaffChatController`, `StaffChatActionsController`, `/api/v1/chat`,
 * origin/develop 438fe6fb). Phân trang 0-based. Parse tại biên.
 */

import { CHAT_CONVERSATION_STATUSES } from "@/constants";
import { CHAT_DEFAULT_SORT } from "@/constants/labels-chat-workspace";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { api } from "@/lib/api/client";

import {
  chatConversationPageSchema,
  chatConversationSchema,
  chatMessagePageSchema,
  chatMessageSchema,
  downloadLinkSchema,
} from "./schemas";

import type { ChatConversationStatus, ChatInboxScope } from "@/constants";
import type { ChatSnoozedFilter, ChatSort, ChatWaitingOn } from "@/constants/labels-chat-workspace";
import type { ChatConversation } from "./schemas";

const CONVERSATIONS = "/chat/conversations";
const conv = (id: string, suffix = "") => `${CONVERSATIONS}/${encodeURIComponent(id)}${suffix}`;

export interface InboxParams {
  scope: ChatInboxScope;
  status?: ChatConversationStatus[];
  /** C-1: chỉ hội thoại người gọi còn tin chưa đọc (đếm như `GET /unread-count`). */
  unread?: boolean;
  /**
   * D12.1 (F9): "Khách đang chờ trả lời" = open, the caller answers for it, `awaiting_reply_since` set — no longer
   * "unread". A scope of its own on the BE: sent with no scope flag.
   */
  awaitingReply?: boolean;
  /** Hội thoại của một khách (liên kết "Mở chat" từ màn khác; dòng khách mở ra ở hộp thư). */
  customerId?: string;
  /**
   * BE `overdue=true` beside the scope's own flag (16 BR-09): the "Quá hạn" quick filter of the list combines with
   * "Của tôi" / "Chưa nhận" (every condition given must hold, BE `InboxFilter`).
   */
  overdue?: boolean;
  /** D12.1 order; absent = {@link CHAT_DEFAULT_SORT}, the one default of every tab. */
  sort?: ChatSort;
  /** D12.1 `waitingOn` (multi). */
  waitingOn?: ChatWaitingOn[];
  /** D8 the caller's own snoozed ones beside the scope; absent = BE default `EXCLUDE`. */
  snoozed?: ChatSnoozedFilter;
  page?: number;
  size?: number;
}

/** Scope → BE flags: `mine` / `unassigned` / `overdue` = true, `mentioned=true` (D12.5), `snoozed=ONLY` (D8). */
function scopeParams(scope: ChatInboxScope, query: URLSearchParams) {
  if (scope === "mentions") query.set("mentioned", "true");
  else if (scope === "snoozed") query.set("snoozed", "ONLY");
  else if (scope !== "all") query.set(scope, "true");
}

/**
 * S1 / C-1: hộp thư. `status` trống = mọi trạng thái trừ đã kết thúc (BE `InboxFilter`). BE chỉ trả hội thoại người gọi
 * đọc được (khách mình phụ trách / lo thay / chưa có Sale, hội thoại còn mở được giao) trừ người giám sát. The caller's
 * own snoozed conversations are left out unless the scope asks for them (D8 `snoozed=EXCLUDE`, the BE default).
 */
export async function listConversations(params: InboxParams, signal?: AbortSignal) {
  const query = new URLSearchParams({
    page: String(Math.max(0, params.page ?? 0)),
    size: String(params.size ?? 20),
  });
  for (const status of params.status ?? []) query.append("status", status);
  for (const waiting of params.waitingOn ?? []) query.append("waitingOn", waiting);
  scopeParams(params.scope, query);
  if (params.overdue) query.set("overdue", "true");
  if (params.unread) query.set("unread", "true");
  if (params.awaitingReply) query.set("awaitingReply", "true");
  if (params.customerId) query.set("customerId", params.customerId);
  query.set("sort", params.sort ?? CHAT_DEFAULT_SORT);
  if (params.snoozed && !query.has("snoozed")) query.set("snoozed", params.snoozed);
  const { data } = await api.get<unknown>(CONVERSATIONS, { params: query, signal });
  const page = chatConversationPageSchema.parse(data);
  return page;
}

/**
 * Every conversation of one customer the caller reads, ended and snoozed ones too (BE `customerId=`, no scope flag, every
 * status, `snoozed=INCLUDE`), page after page until the last. The inbox's customer row opens onto this list, so no
 * conversation of the customer is out of reach: not one on a later page, outside the tab or quick filter, snoozed, or
 * ended (whether a customer has other conversations is unknown from one page; the inbox row has no per-customer count).
 */
export async function listCustomerConversations(customerId: string, signal?: AbortSignal) {
  const size = CHAT_WORKSPACE_LIMITS.customerConversationsSize;
  const items: ChatConversation[] = [];
  for (let page = 0; ; page += 1) {
    const result = await listConversations(
      {
        scope: "all",
        customerId,
        status: [...CHAT_CONVERSATION_STATUSES],
        snoozed: "INCLUDE",
        page,
        size,
      },
      signal,
    );
    items.push(...result.items);
    if (!result.hasNext || result.items.length === 0) return items;
  }
}

export async function getConversation(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(conv(id), { signal });
  return chatConversationSchema.parse(data);
}

/**
 * S4: tin nhắn (gồm ghi chú nội bộ). `before` = trang cũ hơn (mới nhất trước). `deal` (chat by deal §5): only the
 * messages of that deal key, or of the `DESIGN` topic; absent = every message ("Tất cả").
 */
export async function listMessages(
  id: string,
  before?: number,
  signal?: AbortSignal,
  deal?: string | null,
) {
  const params: Record<string, string> = { limit: "50" };
  if (before != null) params.before = String(before);
  if (deal) params.deal = deal;
  const { data } = await api.get<unknown>(conv(id, "/messages"), { params, signal });
  return chatMessagePageSchema.parse(data);
}

/** Tin MỚI HƠN `since` (cũ nhất trước, `nextSince` khi còn): lấp khoảng hở giữa trang cũ đã tải và trang mới nhất. */
export async function listMessagesSince(
  id: string,
  since: number,
  signal?: AbortSignal,
  deal?: string | null,
) {
  const { data } = await api.get<unknown>(conv(id, "/messages"), {
    params: { limit: "50", since: String(since), ...(deal ? { deal } : {}) },
    signal,
  });
  return chatMessagePageSchema.parse(data);
}

/** Sale mở hội thoại với khách (BE `StaffOpenConversation`, 201): về chứng từ của khách hoặc không, kèm tin đầu. */
export async function openConversation(input: {
  customerId: string;
  subject?: string;
  contextKind?: string;
  contextId?: string;
  text?: string;
  clientMessageId?: string;
}) {
  const { data } = await api.post<unknown>(CONVERSATIONS, input);
  return chatConversationSchema.parse(data);
}

const parseMessage = (data: unknown) => chatMessageSchema.parse(data);

/**
 * Chat by deal (contract §3): what a sent message quotes (`replyToId`) and the deal it joins (`deal`: key, quote / order
 * id, or `DESIGN`). A quoted message that has a deal wins over `deal` on the BE. Sent only when set, so a send without
 * them keeps the old body.
 */
export interface DealTarget {
  replyToId?: string | null;
  deal?: string | null;
}

const dealFields = (input: DealTarget) => ({
  ...(input.replyToId ? { replyToId: input.replyToId } : {}),
  ...(input.deal ? { deal: input.deal } : {}),
});
const parseConversation = (data: unknown) => chatConversationSchema.parse(data);

/** S5: trả lời khách. `clientMessageId` chống gửi trùng khi bấm lại. */
export async function sendText(
  input: { id: string; text: string; clientMessageId: string } & DealTarget,
) {
  const { data } = await api.post<unknown>(conv(input.id, "/messages"), {
    text: input.text,
    clientMessageId: input.clientMessageId,
    ...dealFields(input),
  });
  return parseMessage(data);
}

/** S6: ghi chú nội bộ (16 BR-07) — khách không bao giờ thấy. */
export async function sendNote(
  input: {
    id: string;
    text: string;
    clientMessageId: string;
    /** Staff ids from `GET /chat/staff` (BE `InternalNote.mentions`). */
    mentions?: string[];
  } & DealTarget,
) {
  const { data } = await api.post<unknown>(conv(input.id, "/notes"), {
    text: input.text,
    mentions: input.mentions ?? [],
    clientMessageId: input.clientMessageId,
    ...dealFields(input),
  });
  return parseMessage(data);
}

/** S7: gửi file (JPEG/PNG/WebP/PDF ≤ 20 MB), multipart `file` + `caption?` + `clientMessageId?`. */
export async function sendAttachment(
  input: {
    id: string;
    file: File;
    caption?: string;
    clientMessageId: string;
  } & DealTarget,
) {
  const form = new FormData();
  form.append("file", input.file);
  if (input.caption) form.append("caption", input.caption);
  form.append("clientMessageId", input.clientMessageId);
  if (input.replyToId) form.append("replyToId", input.replyToId);
  if (input.deal) form.append("deal", input.deal);
  // Client mặc định `application/json` → axios sẽ đổi FormData thành JSON và mất file; để multipart.
  const { data } = await api.post<unknown>(conv(input.id, "/attachments"), form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return parseMessage(data);
}

export async function attachmentLink(id: string, attachmentId: string) {
  const { data } = await api.get<unknown>(
    conv(id, `/attachments/${encodeURIComponent(attachmentId)}/link`),
  );
  return downloadLinkSchema.parse(data);
}

export async function markRead(input: { id: string; seq?: number }) {
  await api.post<unknown>(conv(input.id, "/read"), input.seq != null ? { seq: input.seq } : {});
}

/** S10: nhận hội thoại (NEW / QUEUED → ASSIGNED). */
export async function claimConversation(input: { id: string }) {
  const { data } = await api.post<unknown>(conv(input.id, "/claim"));
  return parseConversation(data);
}

/**
 * S12: đổi trạng thái theo `nextStatuses`. ESCALATED needs `reason` and `targetUserId` (D6.1); WAITING_ON_INTERNAL needs
 * an open internal question or an inline one (D4, else 409 `CHAT_INTERNAL_REQUEST_REQUIRED`).
 */
export async function changeStatus(input: {
  id: string;
  status: ChatConversationStatus;
  reason?: string;
  targetUserId?: string;
  internalRequest?: { assigneeId: string; question: string; contextId?: string };
}) {
  const { data } = await api.post<unknown>(conv(input.id, "/status"), {
    status: input.status,
    ...(input.reason ? { reason: input.reason } : {}),
    ...(input.targetUserId ? { targetUserId: input.targetUserId } : {}),
    ...(input.internalRequest ? { internalRequest: input.internalRequest } : {}),
  });
  return parseConversation(data);
}
