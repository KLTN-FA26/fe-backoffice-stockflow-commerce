import { CHAT_DEFAULT_SORT } from "@/constants/labels-chat-workspace";

import type { ChatSort } from "@/constants/labels-chat-workspace";
import type { ChatConversation } from "./schemas";

/**
 * The inbox keeps the order the BE answers in, so a fetched page is never re-sorted on the client and there is no
 * client-side "priority first". What the client does on its own is place a row it was just told about (a socket
 * event) where the BE's list would put it: by the same key and tie-break as the BE's `order by`, for the order in force
 * ({@link CHAT_DEFAULT_SORT} unless a query asks for another).
 */
type Keyed = Pick<ChatConversation, "id" | "createdAt" | "lastMessageAt" | "modifiedOrCreatedAt">;

/** The BE's sort key of a row under `sort`, in ms; null when the order has no key the row carries. */
export function inboxKey(row: Keyed, sort: ChatSort = CHAT_DEFAULT_SORT): number | null {
  const at =
    sort === "UPDATED"
      ? row.modifiedOrCreatedAt
      : sort === "RECENT"
        ? (row.lastMessageAt ?? row.createdAt)
        : null;
  const ms = at ? Date.parse(at) : Number.NaN;
  return Number.isFinite(ms) ? ms : null;
}

/** Moves one row to the top, the rest keeping their order. An unknown or first id changes nothing. */
export function moveToFront<T extends { id: string }>(rows: readonly T[], id: string): T[] {
  const at = rows.findIndex((row) => row.id === id);
  if (at <= 0) return [...rows];
  return [rows[at] as T, ...rows.slice(0, at), ...rows.slice(at + 1)];
}

/**
 * Puts the row `id` where `order by key desc, id desc` has it among the others (the BE's `UPDATED` and `RECENT`).
 * Any row without the key, or an order that has none (PRIORITY, WAITING_LONGEST), leaves the page as it is: the
 * refetch that follows every event brings the server's order.
 */
export function placeRow<T extends Keyed>(
  rows: readonly T[],
  id: string,
  sort: ChatSort = CHAT_DEFAULT_SORT,
): T[] {
  const row = rows.find((item) => item.id === id);
  const key = row ? inboxKey(row, sort) : null;
  if (!row || key === null) return [...rows];
  const others = rows.filter((item) => item.id !== id);
  const keys = others.map((item) => inboxKey(item, sort));
  if (keys.some((k) => k === null)) return [...rows];
  const before = (item: T, k: number) => k > key || (k === key && item.id > id);
  const at = others.findIndex((item, i) => !before(item, keys[i] as number));
  const placed = [...others];
  placed.splice(at === -1 ? others.length : at, 0, row);
  return placed;
}
