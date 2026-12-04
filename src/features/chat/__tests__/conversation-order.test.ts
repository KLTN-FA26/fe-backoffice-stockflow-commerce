import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { conversation, customerText } from "../__fixtures__/chat";
import { sortConversations } from "../conversation-order";
import { applyInboxMessage, updateInboxMessage } from "../inbox-message-cache";
import { chatKeys } from "../keys";
import { replaceInboxRow } from "../realtime-cache";
import { chatConversationSchema, chatMessageSchema } from "../schemas";
import { groupByCustomer } from "../selectors-workspace";

const rows = [3, 2, 1].map((hour) =>
  chatConversationSchema.parse({
    ...conversation,
    id: `conversation-${hour}`,
    customerId: `customer-${hour}`,
    lastMessageAt: `2026-12-05T0${hour}:00:00Z`,
  }),
);
const incoming = chatMessageSchema.parse({
  ...customerText,
  id: "new-message",
  conversationId: rows[2]?.id,
  seq: 4,
  body: "Tin nhắn mới",
  sentAt: "2026-12-05T04:00:00Z",
});

describe("conversation activity ordering", () => {
  it("moves the third conversation to the top with preview, time and unread, in pages and customer lists", () => {
    const client = new QueryClient();
    const pageKey = chatKeys.inbox({ scope: "mine" });
    const customerKey = chatKeys.customerInbox(conversation.customerId);
    client.setQueryData(pageKey, { items: rows, totalElements: 3 });
    client.setQueryData(customerKey, rows);
    updateInboxMessage(client, incoming);
    const expected = applyInboxMessage(rows, incoming, false);
    expect(client.getQueryData(pageKey)).toEqual({ items: expected, totalElements: 3 });
    expect(client.getQueryData(customerKey)).toEqual(expected);
    expect(expected.map((row) => row.id)).toEqual([
      "conversation-1",
      "conversation-3",
      "conversation-2",
    ]);
    expect(expected[0]).toMatchObject({
      lastMessage: incoming,
      lastMessageAt: incoming.sentAt,
      unread: 1,
    });
    expect(groupByCustomer(expected, Date.now())[0]?.latest.id).toBe(incoming.conversationId);
    // Fetch and live delivery agree; neither changes the input array or selection by id.
    expect(sortConversations(expected)).toEqual(expected);
    expect(rows[2]?.lastSeq).toBe(3);
  });

  it("moves my sent message too, without adding unread; duplicate and late deliveries do not regress it", () => {
    const sent = applyInboxMessage(rows, incoming, true);
    expect(sent[0]).toMatchObject({ id: incoming.conversationId, unread: 0 });
    expect(applyInboxMessage(sent, incoming, false)).toEqual(sent);
    const late = { ...incoming, seq: 2, sentAt: conversation.createdAt };
    expect(applyInboxMessage(sent, late, false)).toEqual(sent);
    const oldRow = rows[2];
    expect(oldRow).toBeDefined();
    if (oldRow) expect(replaceInboxRow({ items: sent }, oldRow)?.items).toEqual(sent);
  });

  it("keeps priority rows and equal-time order stable", () => {
    const tied = rows.map((row) => ({ ...row, lastMessageAt: incoming.sentAt }));
    expect(sortConversations(tied)).toEqual(tied);
    expect(
      sortConversations([...rows, { ...rows[0], id: "priority", priority: true }])[0]?.id,
    ).toBe("priority");
  });

  it("refetches when the conversation is missing from a cached list", () => {
    const client = new QueryClient();
    client.setQueryData(chatKeys.inbox({ scope: "mine" }), { items: rows.slice(0, 2) });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    updateInboxMessage(client, incoming);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.inboxes() });
  });
});
