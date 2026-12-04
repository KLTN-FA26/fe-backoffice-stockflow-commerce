/**
 * The thread's timeline (CHAT-HOP-DONG D12.2, D12.3, D7): messages, log lines, day separators, the "Khách đã xem"
 * marker and merged-history blocks, in time order. Pure — `Timeline.tsx` only renders what this returns.
 */

import { CHAT_STATUS_LABELS } from "@/constants/labels-chat";
import {
  CHAT_EVENT_LABELS,
  CHAT_EVENT_TYPES,
  CHAT_THREAD_LABELS,
} from "@/constants/labels-chat-workspace";
import { formatDayHeading, toLocalIsoDate } from "@/lib/format/date";

import { shortName } from "./selectors-workspace";

import type { ChatEventType } from "@/constants/labels-chat-workspace";
import type { ChatLogEntry, ChatMergedFrom, ChatMessage, ChatReadMarker } from "./schemas";

export type TimelineItem =
  | { kind: "day"; key: string; label: string }
  | { kind: "message"; key: string; message: ChatMessage }
  | { kind: "event"; key: string; at: string; text: string }
  | { kind: "seen"; key: string; at: string }
  | { kind: "merged"; key: string; source: ChatMergedFrom };

const isShown = (type: string): type is ChatEventType =>
  (CHAT_EVENT_TYPES as readonly string[]).includes(type);

/** One log line in words (D12.2): "Lan chuyển trạng thái sang «Chờ bộ phận khác»". `null` = not shown inline. */
export function eventText(entry: ChatLogEntry): string | null {
  if (!isShown(entry.type)) return null;
  const actor =
    entry.actorType === "SYSTEM" || !entry.actorName
      ? CHAT_THREAD_LABELS.system
      : (shortName(entry.actorName) ?? CHAT_THREAD_LABELS.system);
  const target = entry.targetName ?? null;
  switch (entry.type) {
    case "STATUS_CHANGED":
      return CHAT_EVENT_LABELS.STATUS_CHANGED(
        actor,
        entry.to ?? null,
        entry.to ? CHAT_STATUS_LABELS[entry.to] : null,
      );
    case "ASSIGNED":
      return CHAT_EVENT_LABELS.ASSIGNED(actor, target);
    case "CLAIMED":
      return CHAT_EVENT_LABELS.CLAIMED(actor);
    case "TRANSFERRED":
      return CHAT_EVENT_LABELS.TRANSFERRED(actor, target);
    case "QUEUED":
      return CHAT_EVENT_LABELS.QUEUED();
    case "MERGED":
      // D7 step 11: the source's line carries `into`, the target's `from`
      return entry.detail && "into" in entry.detail
        ? CHAT_EVENT_LABELS.MERGED_INTO(actor)
        : CHAT_EVENT_LABELS.MERGED_FROM(actor);
    case "CONTEXT_ATTACHED":
      return CHAT_EVENT_LABELS.CONTEXT_ATTACHED(actor);
    case "SNOOZED":
      return CHAT_EVENT_LABELS.SNOOZED(actor);
    case "UNSNOOZED":
      return entry.detail?.reason === "CUSTOMER_WROTE"
        ? CHAT_EVENT_LABELS.UNSNOOZED_CUSTOMER()
        : CHAT_EVENT_LABELS.UNSNOOZED(actor);
    case "INTERNAL_REQUEST_OPENED":
      return CHAT_EVENT_LABELS.INTERNAL_REQUEST_OPENED(actor, target);
    case "INTERNAL_REQUEST_ANSWERED":
      return CHAT_EVENT_LABELS.INTERNAL_REQUEST_ANSWERED(actor);
    case "INTERNAL_REQUEST_WITHDRAWN":
      return CHAT_EVENT_LABELS.INTERNAL_REQUEST_WITHDRAWN(actor, target);
    case "MESSAGE_MOVED":
      return entry.detail && "fromConversation" in entry.detail
        ? CHAT_EVENT_LABELS.MESSAGE_MOVED_FROM(actor)
        : CHAT_EVENT_LABELS.MESSAGE_MOVED_TO(actor);
  }
}

/** The seq the customer has read up to (their side's marker), or 0. */
export function customerReadSeq(markers: readonly ChatReadMarker[] | null | undefined): number {
  return (markers ?? [])
    .filter((marker) => marker.side === "CUSTOMER")
    .reduce((max, marker) => Math.max(max, marker.seq), 0);
}

const isCustomerVisibleStaff = (message: ChatMessage) =>
  message.senderType === "AGENT" && message.visibility === "CUSTOMER" && !message.deleted;

function dayLabel(iso: string, now: Date): string {
  const day = toLocalIsoDate(iso);
  const today = toLocalIsoDate(now.toISOString());
  const yesterday = toLocalIsoDate(new Date(now.getTime() - 86_400_000).toISOString());
  if (day === today) return CHAT_THREAD_LABELS.dayToday;
  if (day === yesterday) return CHAT_THREAD_LABELS.dayYesterday;
  return formatDayHeading(iso);
}

interface Dated {
  at: string;
  order: number;
  item: TimelineItem;
}

/**
 * Messages (already in seq order) + shown log lines + merged blocks, sorted by time (messages before log lines of the
 * same instant), with a day separator before each new Vietnam day and "Khách đã xem" right after the last
 * customer-visible staff message the customer has read (D12.3).
 */
export function buildTimeline(
  messages: readonly ChatMessage[],
  events: readonly ChatLogEntry[],
  readMarkers: readonly ChatReadMarker[] | null | undefined,
  mergedFrom: readonly ChatMergedFrom[] | null | undefined,
  now: Date = new Date(),
): TimelineItem[] {
  const readSeq = customerReadSeq(readMarkers);
  const seenIndex = messages.reduce(
    (found, message, index) =>
      isCustomerVisibleStaff(message) && message.seq <= readSeq ? index : found,
    -1,
  );
  const dated: Dated[] = [];
  messages.forEach((message, index) => {
    dated.push({
      at: message.sentAt,
      order: 0,
      item: { kind: "message", key: message.id, message },
    });
    if (index === seenIndex) {
      const at =
        (readMarkers ?? []).find((marker) => marker.side === "CUSTOMER")?.at ?? message.sentAt;
      dated.push({
        at: message.sentAt,
        order: 1,
        item: { kind: "seen", key: `seen-${message.id}`, at },
      });
    }
  });
  for (const entry of events) {
    const text = eventText(entry);
    if (text)
      dated.push({
        at: entry.at,
        order: 2,
        item: { kind: "event", key: entry.id, at: entry.at, text },
      });
  }
  for (const source of mergedFrom ?? []) {
    const at = source.mergedAt ?? source.createdAt ?? now.toISOString();
    dated.push({ at, order: 3, item: { kind: "merged", key: `merged-${source.id}`, source } });
  }
  dated.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.order - b.order);
  const items: TimelineItem[] = [];
  let lastDay: string | null = null;
  for (const { at, item } of dated) {
    const day = toLocalIsoDate(at);
    if (day !== lastDay && item.kind !== "seen") {
      items.push({ kind: "day", key: `day-${day}`, label: dayLabel(at, now) });
      lastDay = day;
    }
    items.push(item);
  }
  return items;
}
