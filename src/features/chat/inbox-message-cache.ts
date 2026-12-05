import { moveToFront } from "./conversation-order";
import { chatKeys } from "./keys";

import type { QueryClient } from "@tanstack/react-query";
import type { ChatConversation, ChatMessage } from "./schemas";
import type { InboxPage } from "./realtime-cache";

const later = (a: string | null | undefined, b: string) =>
  a && Date.parse(a) > Date.parse(b) ? a : b;

/** Sequence makes duplicate delivery (socket + send response) and late events idempotent. */
export function applyInboxMessage(
  rows: readonly ChatConversation[],
  message: ChatMessage,
  own: boolean,
): ChatConversation[] {
  const current = rows.find((row) => row.id === message.conversationId);
  // Duplicate and late deliveries change nothing: neither the row nor its place.
  if (!current || message.seq <= current.lastSeq) return [...rows];
  return moveToFront(
    rows.map((row) =>
      row === current
        ? {
            ...row,
            lastMessage: message,
            lastMessageAt: message.sentAt,
            // A message is a change of the row too: both keys move to it, as the BE's do.
            modifiedOrCreatedAt: later(row.modifiedOrCreatedAt, message.sentAt),
            lastSeq: message.seq,
            unread: row.unread + (own ? 0 : 1),
          }
        : row,
    ),
    message.conversationId,
  );
}

/** Both paginated inboxes and expanded customer arrays live under this query root. */
export function updateInboxMessage(client: QueryClient, message: ChatMessage, own = false) {
  let missing = false;
  client.setQueriesData<InboxPage | ChatConversation[]>(
    { queryKey: chatKeys.inboxes() },
    (data) => {
      if (!data) return data;
      const rows = Array.isArray(data) ? data : data.items;
      if (!rows.some((row) => row.id === message.conversationId)) {
        missing = true;
        return data;
      }
      const items = applyInboxMessage(rows, message, own);
      return Array.isArray(data) ? items : { ...data, items };
    },
  );
  if (missing) void client.invalidateQueries({ queryKey: chatKeys.inboxes() });
}
