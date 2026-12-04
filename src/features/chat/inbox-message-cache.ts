import { sortConversations } from "./conversation-order";
import { chatKeys } from "./keys";

import type { QueryClient } from "@tanstack/react-query";
import type { ChatConversation, ChatMessage } from "./schemas";
import type { InboxPage } from "./realtime-cache";

/** Sequence makes duplicate delivery (socket + send response) and late events idempotent. */
export function applyInboxMessage(
  rows: readonly ChatConversation[],
  message: ChatMessage,
  own: boolean,
): ChatConversation[] {
  return sortConversations(
    rows.map((row) => {
      if (row.id !== message.conversationId || message.seq <= row.lastSeq) return row;
      return {
        ...row,
        lastMessage: message,
        lastMessageAt: message.sentAt,
        lastSeq: message.seq,
        unread: row.unread + (own ? 0 : 1),
      };
    }),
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
