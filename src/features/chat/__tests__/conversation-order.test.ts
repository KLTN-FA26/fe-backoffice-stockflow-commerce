import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { conversation, customerText } from "../__fixtures__/chat";
import { moveToFront } from "../conversation-order";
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
    // Live delivery does not change the input array or selection by id.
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

  it("never re-sorts a page: the BE order (changed last first) stands, priority flag or not", () => {
    // A row whose last message is older sits first because the BE changed it last.
    const beOrder = [
      { ...rows[2], id: "changed-last" },
      { ...rows[0], id: "priority", priority: true },
      { ...rows[1], id: "newest-message" },
    ] as typeof rows;
    const client = new QueryClient();
    const pageKey = chatKeys.inbox({ scope: "mine" });
    client.setQueryData(pageKey, { items: beOrder });
    const other = chatMessageSchema.parse({ ...incoming, conversationId: "unknown-conversation" });
    updateInboxMessage(client, other);
    expect((client.getQueryData(pageKey) as { items: typeof rows }).items.map((r) => r.id)).toEqual(
      ["changed-last", "priority", "newest-message"],
    );
    const replaced = replaceInboxRow({ items: beOrder }, { ...(beOrder[2] as (typeof rows)[0]) });
    expect(replaced?.items.map((r) => r.id)).toEqual([
      "changed-last",
      "priority",
      "newest-message",
    ]);
  });

  it("moveToFront keeps the others in place, and an unknown or first id changes nothing", () => {
    const ids = (list: { id: string }[]) => list.map((r) => r.id);
    expect(ids(moveToFront(rows, "conversation-1"))).toEqual([
      "conversation-1",
      "conversation-3",
      "conversation-2",
    ]);
    expect(ids(moveToFront(rows, "conversation-3"))).toEqual(ids(rows));
    expect(ids(moveToFront(rows, "nope"))).toEqual(ids(rows));
  });

  it("refetches when the conversation is missing from a cached list", () => {
    const client = new QueryClient();
    client.setQueryData(chatKeys.inbox({ scope: "mine" }), { items: rows.slice(0, 2) });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    updateInboxMessage(client, incoming);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.inboxes() });
  });
});
