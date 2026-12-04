import type { ChatConversation } from "./schemas";

type Activity = Pick<ChatConversation, "lastMessageAt" | "createdAt"> & { priority?: boolean };

const timestamp = (row: Activity) => Date.parse(row.lastMessageAt ?? row.createdAt) || 0;

/** Preserve the house priority flag; equal activity keeps its previous order (stable sort). */
export function compareConversationActivity(a: Activity, b: Activity): number {
  return Number(!!b.priority) - Number(!!a.priority) || timestamp(b) - timestamp(a);
}

/** Shared by GET/polling, socket updates and customer/project lists. Never mutates cache data. */
export function sortConversations<T extends Activity>(rows: readonly T[]): T[] {
  return [...rows].sort(compareConversationActivity);
}
