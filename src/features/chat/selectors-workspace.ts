/**
 * Chat workspace — pure readers of a conversation row (CHAT-HOP-DONG D1, D12.1, D13): initials, short names, who it is
 * waiting for, the waiting badge's tone, mention segments of a note, merge candidates, open orders of the pane.
 */

import {
  CHAT_MERGED_STATUS_LABEL,
  CHAT_STATUS_LABELS,
  CHAT_STATUS_TONE_KEY,
} from "@/constants/labels-chat";
import { CHAT_LIST_LABELS, CHAT_WAITING_ON_LABELS } from "@/constants/labels-chat-workspace";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";
import { formatDuration } from "@/lib/format/date";

import { isEnded, isMerged } from "./lifecycle";
import { conversationProjectName } from "./project-selectors";
import { contextStatusLabel } from "./selectors";

import type { ChatWaitingOn } from "@/constants/labels-chat-workspace";
import type { ChatConversation, CustomerDocument, DocumentCandidate } from "./schemas";

const HOUR = 3_600_000;
/** Legal-form words a customer's name starts with; the initials skip them ("Công ty TNHH Căn Tin…" → "CT"). */
const LEGAL_PREFIX = /^(công ty|cty|tnhh|cổ phần|cp|mtv|một thành viên|dntn|hộ kinh doanh|hkd)\s+/i;

const words = (name: string) => name.trim().split(/\s+/).filter(Boolean);
const initial = (word: string | undefined) => (word ? word.charAt(0).toLocaleUpperCase("vi") : "");

/**
 * The name people use for a customer: its legal form dropped ("Công ty TNHH Căn Tin Văn Phòng Xanh" → "Căn Tin Văn
 * Phòng Xanh"), as rows of a 320 px pane show it; the full name stays in the row's title and the context pane.
 */
export function shortCustomerName(name: string | null | undefined): string {
  let rest = (name ?? "").trim();
  for (let i = 0; i < 4 && LEGAL_PREFIX.test(rest); i += 1) rest = rest.replace(LEGAL_PREFIX, "");
  return rest;
}

/** A company's initials: the first two words after its legal form ("Xôi Gà Sáng Sớm" → "XG"). */
export function customerInitials(name: string | null | undefined): string {
  const parts = words(shortCustomerName(name));
  return `${initial(parts[0])}${initial(parts[1])}` || "?";
}

/** A Vietnamese person's initials: the last two words ("Nguyễn Thị Lan" → "TL"). */
export function personInitials(name: string | null | undefined): string {
  const parts = words(name ?? "");
  return `${initial(parts[parts.length - 2])}${initial(parts[parts.length - 1])}` || "?";
}

/** The given name, as colleagues call each other ("Nguyễn Thị Lan" → "Lan"). */
export function shortName(name: string | null | undefined): string | null {
  const parts = words(name ?? "");
  return parts[parts.length - 1] ?? null;
}

/** The customer waits on us (badge shown); waiting on the customer or nobody shows no badge. */
const CUSTOMER_WAITS: readonly ChatWaitingOn[] = ["SALES_CLAIM", "SALES", "INTERNAL", "SUPERVISOR"];

type WaitingFields = Pick<
  ChatConversation,
  "waitingOn" | "waitingSince" | "firstResponseOverdue" | "resolutionOverdue"
>;

/** How long the customer has waited (ms), or `null` when they are not waiting on us. */
export function waitedMs(conversation: WaitingFields, now: number): number | null {
  const on = conversation.waitingOn;
  if (!on || !CUSTOMER_WAITS.includes(on) || !conversation.waitingSince) return null;
  const since = Date.parse(conversation.waitingSince);
  return Number.isFinite(since) ? Math.max(0, now - since) : null;
}

/** D12.1: warning, or danger when overdue (BR-09) or after 24 h. */
export function waitingTone(conversation: WaitingFields, now: number): "warning" | "danger" | null {
  const ms = waitedMs(conversation, now);
  if (ms === null) return null;
  const overdue = conversation.firstResponseOverdue || conversation.resolutionOverdue;
  return overdue || ms >= CHAT_WORKSPACE_LIMITS.waitingDangerHours * HOUR ? "danger" : "warning";
}

/** "2 giờ" — how long the customer has waited, or `null` when nobody waits on us (D12.1 badge "chờ 2 giờ"). */
export function waitingDuration(conversation: WaitingFields, now: number): string | null {
  const ms = waitedMs(conversation, now);
  return ms === null ? null : formatDuration(ms);
}

/**
 * One row of the list per customer (owner feedback 2026-12-04: a Sales person with many customers saw a wall of
 * "Trao đổi chung" rows). The customer who has waited on us longest comes first; customers nobody waits on follow in
 * the BE's order (`PRIORITY`), where their first conversation stood. A customer's conversations keep the BE's order.
 */
export interface CustomerGroup {
  customerId: string;
  customerName: string | null;
  customerCode: string | null;
  /** The person who wrote last for the customer (the inbox row carries no contact field), else `null`. */
  contactName: string | null;
  /** The customer's conversations among the rows given, in the BE's order. */
  conversations: ChatConversation[];
  /** The most recently active of them: its message is the row's snippet. */
  latest: ChatConversation;
  /** The one the customer has waited on us longest (the row's one waiting signal), or `null`. */
  longestWaiting: ChatConversation | null;
  /** Unread messages of all of them. */
  unread: number;
}

const activity = (c: Pick<ChatConversation, "lastMessageAt" | "createdAt">) =>
  Date.parse(c.lastMessageAt ?? c.createdAt) || 0;

/**
 * D8, owner decision 2026-12-04: a conversation the caller snoozed stays out of the list until its time, then comes back
 * by itself. The BE leaves them out already (`snoozed=EXCLUDE`); this hides one whose time has not come yet between two
 * refreshes, and lets it back as soon as the clock passes it. `snoozedByMe` absent counts as the caller's own.
 */
export function hiddenBySnooze(
  conversation: Pick<ChatConversation, "snoozedUntil" | "snoozedByMe">,
  now: number,
): boolean {
  if (!conversation.snoozedUntil || conversation.snoozedByMe === false) return false;
  const until = Date.parse(conversation.snoozedUntil);
  return Number.isFinite(until) && until > now;
}

/** Whether the customer waits on the caller: a Sales reply or claim not aimed at someone else. */
export function waitsOnMe(
  conversation: Pick<ChatConversation, "waitingOn" | "waitingFor">,
  meId: string | null | undefined,
): boolean {
  const on = conversation.waitingOn;
  if (on !== "SALES" && on !== "SALES_CLAIM") return false;
  const target = conversation.waitingFor?.userId;
  return !target || (!!meId && target === meId);
}

/** Groups inbox rows by customer, the longest wait first (see {@link CustomerGroup}). */
export function groupByCustomer(rows: readonly ChatConversation[], now: number): CustomerGroup[] {
  const byCustomer = new Map<string, ChatConversation[]>();
  for (const row of rows) {
    const list = byCustomer.get(row.customerId);
    if (list) list.push(row);
    else byCustomer.set(row.customerId, [row]);
  }
  const groups = [...byCustomer.entries()].map(([customerId, conversations]) => {
    const first = conversations[0] as ChatConversation;
    const latest = conversations.reduce((a, b) => (activity(b) > activity(a) ? b : a), first);
    let longestWaiting: ChatConversation | null = null;
    let longest = -1;
    for (const c of conversations) {
      const ms = waitedMs(c, now);
      if (ms !== null && ms > longest) [longest, longestWaiting] = [ms, c];
    }
    const contact = [...conversations]
      .sort((a, b) => activity(b) - activity(a))
      .map((c) => c.lastMessage)
      .find((m) => m?.senderType === "CUSTOMER" && !!m.senderName);
    return {
      customerId,
      customerName: conversations.find((c) => c.customerName)?.customerName ?? null,
      customerCode: conversations.find((c) => c.customerCode)?.customerCode ?? null,
      contactName: contact?.senderName ?? null,
      conversations,
      latest,
      longestWaiting,
      unread: conversations.reduce((sum, c) => sum + c.unread, 0),
    };
  });
  const waited = (g: CustomerGroup) =>
    g.longestWaiting ? (waitedMs(g.longestWaiting, now) ?? -1) : -1;
  // Array#sort is stable: equal waits (and nobody waiting) keep the BE's order
  return groups.sort((a, b) => waited(b) - waited(a));
}

/**
 * A customer's conversations as its opened row lists them: "Trao đổi chung" first (the latest first when there are
 * several), then each project conversation by project name.
 */
export function customerConversationsOrder<
  T extends Pick<ChatConversation, "project" | "lastMessageAt" | "createdAt">,
>(rows: readonly T[]): T[] {
  const general = rows.filter((c) => !c.project).sort((a, b) => activity(b) - activity(a));
  const projects = rows
    .filter((c) => !!c.project)
    .sort((a, b) => conversationProjectName(a).localeCompare(conversationProjectName(b), "vi"));
  return [...general, ...projects];
}

/**
 * A customer's opened row (owner feedback 2026-12-04): the conversations still going ("Trao đổi chung" first, then each
 * project by name), and the ended ones apart ("Cũ"), the latest first. A merged source counts as ended.
 */
export function splitCustomerConversations<
  T extends Pick<
    ChatConversation,
    "project" | "lastMessageAt" | "createdAt" | "status" | "mergedIntoId"
  >,
>(rows: readonly T[]): { current: T[]; older: T[] } {
  const ended = (c: T) => isEnded(c.status) || isMerged(c);
  return {
    current: customerConversationsOrder(rows.filter((c) => !ended(c))),
    older: rows.filter(ended).sort((a, b) => activity(b) - activity(a)),
  };
}

export interface StatusChip {
  label: string;
  /** Status-map key whose tone the chip takes (never hand-coloured). */
  toneKey: string;
}

/**
 * D1: the status pill of a row / the header. The label says who is waited on: a merged source reads "Đã gộp…", an
 * ACTIVE conversation whose customer is unanswered reads "Chờ Sale trả lời" ("Chờ bạn trả lời" when that is the viewer).
 */
export function statusChip(
  conversation: Pick<ChatConversation, "status" | "mergedIntoId" | "waitingOn" | "waitingFor">,
  meId: string | null | undefined,
): StatusChip {
  if (conversation.mergedIntoId) return { label: CHAT_MERGED_STATUS_LABEL, toneKey: "Closed" };
  const waitingForMe = !!meId && conversation.waitingFor?.userId === meId;
  if (conversation.waitingOn === "SALES" && waitingForMe)
    return { label: CHAT_LIST_LABELS.waitingForYou, toneKey: CHAT_STATUS_TONE_KEY.ASSIGNED };
  if (conversation.status === "ACTIVE" && conversation.waitingOn === "SALES")
    return { label: CHAT_WAITING_ON_LABELS.SALES, toneKey: CHAT_STATUS_TONE_KEY.ASSIGNED };
  return {
    label: CHAT_STATUS_LABELS[conversation.status],
    toneKey: CHAT_STATUS_TONE_KEY[conversation.status],
  };
}

/**
 * Splits a note into plain text and `@Name` mentions. The BE sends mentioned ids only, so a mention is "@" followed by
 * capitalised words (Vietnamese names), e.g. "@Đỗ Văn Quân kiểm tra" → mention "@Đỗ Văn Quân".
 */
export function mentionSegments(body: string): { text: string; mention: boolean }[] {
  const pattern = /@\p{Lu}[\p{L}\p{M}]*(?:\s\p{Lu}[\p{L}\p{M}]*)*/gu;
  const segments: { text: string; mention: boolean }[] = [];
  let last = 0;
  for (const match of body.matchAll(pattern)) {
    const at = match.index;
    if (at > last) segments.push({ text: body.slice(last, at), mention: false });
    segments.push({ text: match[0], mention: true });
    last = at + match[0].length;
  }
  if (last < body.length) segments.push({ text: body.slice(last), mention: false });
  return segments;
}

/** D7: candidates the oldest first — the dialog preselects the first, so history gathers in one place. */
export function sortedCandidates<T extends Pick<ChatConversation, "createdAt">>(
  rows: readonly T[],
): T[] {
  return [...rows].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

/** D13: the pane's open orders, each tagged when this conversation is about it (computed on the client). */
export function openOrdersOf(
  orders: readonly CustomerDocument[],
  conversation: Pick<ChatConversation, "contexts">,
): (CustomerDocument & { inThisConversation: boolean })[] {
  const about = new Set(
    conversation.contexts.filter((c) => c.kind === "ORDER").map((c) => c.refId),
  );
  return orders
    .map((order) => ({ ...order, inThisConversation: about.has(order.id) }))
    .sort((a, b) => Number(b.inThisConversation) - Number(a.inThisConversation));
}

/** An order's BE status as a chip: words of the order domain, tone of the status-map (never a raw code). */
export function orderStatusChip(status: string | null | undefined): StatusChip | null {
  if (!status) return null;
  const fe = (REPORT_ORDER_STATUS_TO_FE as Readonly<Record<string, string>>)[status];
  return { label: contextStatusLabel("ORDER", status), toneKey: fe ?? status };
}

/**
 * A customer's documents of one kind (all nine kinds, the same source as "Gắn chứng từ") as the options of the
 * "Mở hội thoại" select: "code · status" (D12.6).
 */
export function documentOptions(documents: readonly DocumentCandidate[] | undefined) {
  return (documents ?? []).map((document) => ({
    id: document.refId,
    label: document.status
      ? `${document.label ?? ""} · ${contextStatusLabel(document.kind, document.status)}`
      : (document.label ?? ""),
  }));
}
