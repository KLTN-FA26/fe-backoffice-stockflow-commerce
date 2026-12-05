/**
 * Chat — pure cache updates for socket events (FE fix list A.3). The socket only ever adds what a refetch would bring:
 * a message by its id, an inbox row by its id. What decides buttons (`canReply`, `canClaim`, `canAssign`,
 * `nextStatuses`) is never taken from a socket row: the queue's realtime row is no one's in particular
 * (`ChatViews.staffBroadcastRow`), so the viewer's own values stay until the GET brings fresh ones.
 */

import { CHAT_DEFAULT_SORT } from "@/constants/labels-chat-workspace";

import { placeRow } from "./conversation-order";

import type { ChatInboxScope } from "@/constants";
import type { ChatSort } from "@/constants/labels-chat-workspace";
import type { ChatConversation, ChatMessage, ChatMessagePage } from "./schemas";

export interface InboxPage {
  items: ChatConversation[];
}

export interface MessagePages {
  pages: ChatMessagePage[];
  pageParams: unknown[];
}

/**
 * Chat by deal (contract §2): a customer-visible message is pushed as the customer sees it, so a message tagged with a
 * deal the customer cannot see yet arrives with `deal: null`. A deal is never removed once set, so a pushed `null`
 * never replaces the deal the staff view already holds for that id.
 */
export function keepKnownDeal(held: ChatMessage | undefined, incoming: ChatMessage): ChatMessage {
  return !incoming.deal && held?.deal ? { ...incoming, deal: held.deal } : incoming;
}

/**
 * The deal some cached read of the conversation already holds for message `id` - the newest page, older or gap pages,
 * a page read through one deal - or null. A push that is not in the cache it lands in (a deal page loaded it, the
 * "Tất cả" page did not) keeps the deal through this; a message no read has brought yet has none to keep, and the
 * tag action's 409 refetches it (`MessageDealParts`).
 */
export function knownDealIn(cached: readonly unknown[], id: string): ChatMessage["deal"] {
  for (const data of cached) {
    for (const items of itemLists(data)) {
      const deal = items.find((item) => item.id === id)?.deal;
      if (deal) return deal;
    }
  }
  return null;
}

function itemLists(data: unknown): ChatMessage[][] {
  if (typeof data !== "object" || data === null) return [];
  if ("items" in data && Array.isArray(data.items)) return [data.items as ChatMessage[]];
  if ("pages" in data && Array.isArray(data.pages))
    return (data.pages as unknown[]).flatMap((page) => itemLists(page));
  return [];
}

/**
 * The newest page (`GET .../messages`, the newest first) with `message` in it: replaced by id when present, else added
 * in `seq` order. No page loaded yet → nothing (the first GET brings it).
 */
export function upsertMessage(
  page: ChatMessagePage | undefined,
  message: ChatMessage,
): ChatMessagePage | undefined {
  if (!page) return page;
  const present = page.items.some((item) => item.id === message.id);
  const items = present
    ? page.items.map((item) => (item.id === message.id ? keepKnownDeal(item, message) : item))
    : [...page.items, message].sort((a, b) => b.seq - a.seq);
  return { ...page, items, lastSeq: Math.max(page.lastSeq, message.seq) };
}

/** Older / gap pages: only an edit of a message already shown (a new one belongs to the newest page). */
export function replaceMessageInPages<T extends MessagePages>(
  data: T | undefined,
  message: ChatMessage,
): T | undefined {
  if (!data?.pages.some((page) => page.items.some((item) => item.id === message.id))) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.id === message.id ? keepKnownDeal(item, message) : item,
      ),
    })),
  };
}

/**
 * An inbox page with the socket's row in place of the row of the same id. The viewer's own figures stay: `unread`
 * (the broadcast row counts for nobody) and the action flags. A row not on the page is left to the refetch, which
 * knows whether it belongs to this filter and page.
 *
 * Order: the row is placed where the BE's list would put it (`placeRow`, by the key of `sort`), never by a rule of the
 * client's own. An event older than what the page already holds - a lower `lastSeq`, or an earlier
 * `modifiedOrCreatedAt` - is ignored, so a late frame cannot move a row back.
 */
export function replaceInboxRow<T extends InboxPage>(
  page: T | undefined,
  row: ChatConversation,
  sort: ChatSort = CHAT_DEFAULT_SORT,
): T | undefined {
  const held = page?.items.find((item) => item.id === row.id);
  if (!page || !held || isStale(held, row)) return page;
  const items = page.items.map((item) =>
    item.id === row.id
      ? {
          ...row,
          unread: item.unread,
          nextStatuses: item.nextStatuses,
          canReply: item.canReply,
          canClaim: item.canClaim,
          canAssign: item.canAssign,
        }
      : item,
  );
  return { ...page, items: placeRow(items, row.id, sort) };
}

/** Whether `incoming` says less than what is already held: a lower sequence or an earlier change stamp. */
export function isStale(held: ChatConversation, incoming: ChatConversation): boolean {
  if (incoming.lastSeq < held.lastSeq) return true;
  const heldAt = held.modifiedOrCreatedAt ? Date.parse(held.modifiedOrCreatedAt) : Number.NaN;
  const incomingAt = incoming.modifiedOrCreatedAt
    ? Date.parse(incoming.modifiedOrCreatedAt)
    : Number.NaN;
  return Number.isFinite(heldAt) && Number.isFinite(incomingAt) && incomingAt < heldAt;
}

/**
 * Whether the row, as the socket tells it, has left the tab `scope` for good: claimed by someone leaves "Chưa nhận",
 * handed to someone else leaves "Của tôi". Only these two are decided here, because the row alone says it; every other
 * way in or out of a tab (a snooze, an overdue flag, a filter) is left to the refetch, as is a row entering a tab.
 */
export function leavesScope(
  scope: ChatInboxScope | undefined,
  row: Pick<ChatConversation, "assignedAgentId">,
  meId: string | null | undefined,
): boolean {
  if (scope === "unassigned") return !!row.assignedAgentId;
  if (scope === "mine") return !!meId && row.assignedAgentId !== meId;
  return false;
}

/** The inbox tab a cached query belongs to (`chatKeys.inbox(params)`); undefined for a customer's expanded list. */
export function scopeOfInboxKey(queryKey: readonly unknown[]): ChatInboxScope | undefined {
  const params = queryKey[2];
  return typeof params === "object" && params !== null && "scope" in params
    ? (params.scope as ChatInboxScope)
    : undefined;
}

/** The order a cached inbox query was fetched in (its `sort`, else the default); undefined for a customer's list. */
export function sortOfInboxKey(queryKey: readonly unknown[]): ChatSort {
  const params = queryKey[2];
  return typeof params === "object" && params !== null && "sort" in params && params.sort
    ? (params.sort as ChatSort)
    : CHAT_DEFAULT_SORT;
}
