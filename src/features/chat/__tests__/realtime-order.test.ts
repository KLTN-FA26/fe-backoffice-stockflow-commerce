import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { conversation } from "../__fixtures__/chat";
import { inboxKey, placeRow } from "../conversation-order";
import { chatKeys } from "../keys";
import {
  isStale,
  leavesScope,
  replaceInboxRow,
  scopeOfInboxKey,
  sortOfInboxKey,
} from "../realtime-cache";
import { chatConversationSchema } from "../schemas";

const row = (id: string, modified: string, lastMessage?: string, extra = {}) =>
  chatConversationSchema.parse({
    ...conversation,
    id,
    customerId: `c-${id}`,
    lastMessageAt: lastMessage ?? modified,
    modifiedOrCreatedAt: modified,
    lastSeq: 1,
    ...extra,
  });
const at = (hour: number) => `2026-12-05T${String(hour).padStart(2, "0")}:00:00Z`;
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

// The BE's `order by modifiedOrCreatedAt desc, id desc`.
const page = [row("c", at(9)), row("b", at(8)), row("a", at(7))];

describe("inbox order of a live row follows the BE order in force", () => {
  it("places a changed row by modifiedOrCreatedAt (UPDATED): a change that is no message goes to the top", () => {
    const changed = row("a", at(10), at(7), { lastSeq: 1 });
    const next = replaceInboxRow({ items: page }, changed, "UPDATED");
    expect(ids(next?.items ?? [])).toEqual(["a", "c", "b"]);
  });

  it("places by the last message under RECENT: the same change does not move it", () => {
    const changed = row("a", at(10), at(7));
    const next = replaceInboxRow(
      { items: [row("c", at(9), at(9)), row("b", at(8), at(8)), row("a", at(7), at(7))] },
      changed,
      "RECENT",
    );
    expect(ids(next?.items ?? [])).toEqual(["c", "b", "a"]);
  });

  it("breaks a tie like the BE: id descending", () => {
    const same = [row("b", at(9)), row("a", at(9))];
    expect(ids(placeRow([row("a", at(9)), row("b", at(9))], "a", "UPDATED"))).toEqual(ids(same));
    expect(ids(placeRow([row("a", at(9)), row("b", at(9))], "b", "UPDATED"))).toEqual(ids(same));
  });

  it("ignores a frame older than the row it holds: no regression of the place or the data", () => {
    const held = row("b", at(8), at(8), { lastSeq: 5 });
    const late = row("b", at(6), at(6), { lastSeq: 5, status: "CLOSED" });
    expect(isStale(held, late)).toBe(true);
    const next = replaceInboxRow({ items: [row("c", at(9)), held, row("a", at(7))] }, late);
    expect(ids(next?.items ?? [])).toEqual(["c", "b", "a"]);
    expect(next?.items[1]?.status).toBe(held.status);
    // Out of order by sequence, too.
    expect(isStale(held, row("b", at(9), at(9), { lastSeq: 4 }))).toBe(true);
  });

  it("two events arriving in reverse order settle on the newest one", () => {
    const older = row("a", at(10), at(7), { lastSeq: 2 });
    const newer = row("a", at(11), at(7), { lastSeq: 2 });
    const first = replaceInboxRow({ items: page }, newer);
    const second = replaceInboxRow(first, older);
    expect(second?.items[0]).toMatchObject({ id: "a", modifiedOrCreatedAt: at(11) });
  });

  it("leaves the page alone when a row has no key or the order has none (the refetch decides)", () => {
    const bare = chatConversationSchema.parse({ ...conversation, id: "z", lastSeq: 1 });
    const items = [row("c", at(9)), row("a", at(7))];
    expect(ids(placeRow([...items, bare], "a", "UPDATED"))).toEqual(["c", "a", "z"]);
    expect(ids(placeRow(page, "a", "PRIORITY"))).toEqual(ids(page));
    expect(inboxKey(bare, "PRIORITY")).toBeNull();
  });

  it("a claim removes the row from 'Chưa nhận' and from another person's 'Của tôi' only", () => {
    const claimed = { assignedAgentId: "me" };
    expect(leavesScope("unassigned", claimed, "me")).toBe(true);
    expect(leavesScope("unassigned", { assignedAgentId: null }, "me")).toBe(false);
    expect(leavesScope("mine", claimed, "me")).toBe(false);
    expect(leavesScope("mine", { assignedAgentId: "other" }, "me")).toBe(true);
    expect(leavesScope("all", claimed, "me")).toBe(false);
    expect(leavesScope("overdue", claimed, "me")).toBe(false);
  });

  it("reads the tab and the order of a cached inbox query from its key", () => {
    expect(scopeOfInboxKey(chatKeys.inbox({ scope: "unassigned" }))).toBe("unassigned");
    expect(scopeOfInboxKey(chatKeys.customerInbox("c-1"))).toBeUndefined();
    expect(sortOfInboxKey(chatKeys.inbox({ scope: "mine" }))).toBe("UPDATED");
    expect(sortOfInboxKey(chatKeys.inbox({ scope: "mine", sort: "RECENT" }))).toBe("RECENT");
    expect(new QueryClient().getQueryCache().findAll({ queryKey: chatKeys.inboxes() })).toEqual([]);
  });
});
