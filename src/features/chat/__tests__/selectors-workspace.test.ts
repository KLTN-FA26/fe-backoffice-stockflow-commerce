import { describe, expect, it } from "vitest";

import { CHAT_CONVERSATION_STATUSES } from "@/constants";
import {
  CHAT_CARD_LABELS,
  CHAT_CONTEXT_LABELS,
  CHAT_STATUS_LABELS,
  CHAT_STATUS_TONE_KEY,
} from "@/constants/labels-chat";
import { CHAT_COMPOSER_LABELS } from "@/constants";
import { toneOf } from "@/lib/status-map";

import { conversation } from "../__fixtures__/chat";
import {
  chatConversationSchema,
  escalateInputSchema,
  askInternalInputSchema,
  snoozeInputSchema,
} from "../schemas";
import {
  customerConversationsOrder,
  customerInitials,
  groupByCustomer,
  hiddenBySnooze,
  mentionSegments,
  openOrdersOf,
  personInitials,
  shortCustomerName,
  shortName,
  sortedCandidates,
  splitCustomerConversations,
  statusChip,
  waitingDuration,
  waitingTone,
  waitsOnMe,
} from "../selectors-workspace";
import { snoozePresetTime } from "../snooze";
import { isTypingTarget, shortcutOf } from "../components/use-chat-shortcuts";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-03T05:00:00Z");

describe("labels (D1, F18, F19)", () => {
  it("every status has a staff label and a tone; no label says 'Đã giao'", () => {
    for (const status of CHAT_CONVERSATION_STATUSES) {
      expect(CHAT_STATUS_LABELS[status]).toBeTruthy();
      expect(CHAT_STATUS_LABELS[status]).not.toMatch(/Đã giao/);
      expect(CHAT_STATUS_TONE_KEY[status]).toBeTruthy();
    }
  });

  it("D1 tones: ESCALATED danger, QUEUED / WAITING_ON_INTERNAL warning, CLOSED muted", () => {
    expect(toneOf(CHAT_STATUS_TONE_KEY.ESCALATED)).toBe("danger");
    expect(toneOf(CHAT_STATUS_TONE_KEY.QUEUED)).toBe("warning");
    expect(toneOf(CHAT_STATUS_TONE_KEY.WAITING_ON_INTERNAL)).toBe("warning");
    expect(toneOf(CHAT_STATUS_TONE_KEY.ASSIGNED)).toBe("info");
    expect(toneOf(CHAT_STATUS_TONE_KEY.ACTIVE)).toBe("positive");
    expect(toneOf(CHAT_STATUS_TONE_KEY.CLOSED)).toBe("muted");
  });

  it("PRODUCTION_ORDER is 'Đơn sản xuất'; the three after-sales cards have names", () => {
    expect(CHAT_CONTEXT_LABELS.PRODUCTION_ORDER).toBe("Đơn sản xuất");
    for (const kind of ["CANCELLATION_REQUEST", "RETURN_REQUEST", "DELIVERY_FAILURE"])
      expect(CHAT_CARD_LABELS[kind]).toBeTruthy();
    expect(CHAT_COMPOSER_LABELS.sendNote).toBe("Lưu ghi chú");
  });
});

describe("names and initials", () => {
  it("drops the legal form from a customer's name; initials of companies and people", () => {
    expect(shortCustomerName("Công ty TNHH Căn Tin Văn Phòng Xanh")).toBe("Căn Tin Văn Phòng Xanh");
    expect(customerInitials("Công ty TNHH Căn Tin Văn Phòng Xanh")).toBe("CT");
    expect(personInitials("Nguyễn Thị Lan")).toBe("TL");
    expect(shortName("Nguyễn Thị Lan")).toBe("Lan");
    // Phần chú trong ngoặc ở cuối không phải tên
    expect(personInitials("Nguyễn Thị Lan (Sale)")).toBe("TL");
    expect(shortName("Nguyễn Thị Lan (Sale)")).toBe("Lan");
    expect(customerInitials(null)).toBe("?");
  });
});

describe("waiting badge (D12.1)", () => {
  const waiting = (hours: number, over = {}) => ({
    waitingOn: "SALES" as const,
    waitingSince: new Date(NOW - hours * HOUR).toISOString(),
    firstResponseOverdue: false,
    resolutionOverdue: false,
    ...over,
  });
  it("warning under 24 h, danger from 24 h or when overdue (BR-09); none when we wait on the customer", () => {
    expect(waitingTone(waiting(2), NOW)).toBe("warning");
    expect(waitingDuration(waiting(2), NOW)).toBe("2 giờ");
    expect(waitingTone(waiting(24), NOW)).toBe("danger");
    expect(waitingTone(waiting(1, { resolutionOverdue: true }), NOW)).toBe("danger");
    expect(waitingTone(waiting(30, { waitingOn: "CUSTOMER" }), NOW)).toBeNull();
    expect(waitingDuration(waiting(5 * 24), NOW)).toBe("5 ngày");
  });
});

describe("status chip (D1)", () => {
  it("says who is waited on: me, Sales, or the merged label", () => {
    expect(
      statusChip(
        { status: "ACTIVE", waitingOn: "SALES", waitingFor: { userId: "me", name: "A" } },
        "me",
      ).label,
    ).toBe("Chờ bạn trả lời");
    expect(statusChip({ status: "ACTIVE", waitingOn: "SALES" }, "me").label).toBe(
      "Chờ Sale trả lời",
    );
    expect(statusChip({ status: "CLOSED", mergedIntoId: "x" }, "me").label).toBe(
      "Đã gộp vào hội thoại khác",
    );
    expect(statusChip({ status: "ESCALATED" }, "me").label).toBe("Chờ quản lý xử lý");
  });
});

describe("mentions, candidates, open orders", () => {
  it("splits capitalised @Name mentions out of a note", () => {
    expect(mentionSegments("@Đỗ Văn Quân kiểm tra giúp em")).toEqual([
      { text: "@Đỗ Văn Quân", mention: true },
      { text: " kiểm tra giúp em", mention: false },
    ]);
    expect(mentionSegments("gửi ke.toan@demo.vn")).toEqual([
      { text: "gửi ke.toan@demo.vn", mention: false },
    ]);
  });

  it("D7: merge candidates the oldest first", () => {
    const rows = [{ createdAt: "2026-12-02T00:00:00Z" }, { createdAt: "2026-11-01T00:00:00Z" }];
    expect(sortedCandidates(rows)[0]?.createdAt).toBe("2026-11-01T00:00:00Z");
  });

  it("D13: the order this conversation is about comes first, tagged", () => {
    const orders = [
      { id: "o-1", number: "SO-1", status: null, amount: null, currency: null, createdAt: null },
      { id: "o-2", number: "SO-2", status: null, amount: null, currency: null, createdAt: null },
    ];
    const rows = openOrdersOf(orders, {
      contexts: [
        {
          id: "c",
          kind: "ORDER",
          refId: "o-2",
          primary: true,
          label: null,
          status: null,
          productId: null,
          sku: null,
        },
      ],
    });
    expect(rows.map((row) => [row.id, row.inThisConversation])).toEqual([
      ["o-2", true],
      ["o-1", false],
    ]);
  });
});

describe("snooze (D8)", () => {
  const now = new Date("2026-12-03T05:00:00Z"); // Thursday 12:00 in Vietnam
  it("presets: +1 h, tomorrow and next Monday at the opening", () => {
    expect(snoozePresetTime("IN_1H", now)).toBe("2026-12-03T13:00");
    expect(snoozePresetTime("TOMORROW", now)).toBe("2026-12-04T08:00");
    expect(snoozePresetTime("NEXT_MONDAY", now)).toBe("2026-12-07T08:00");
    expect(snoozePresetTime("CUSTOM", now)).toBeNull();
  });

  it("the window is 5 minutes to 30 days", () => {
    const schema = snoozeInputSchema(() => now.getTime());
    expect(schema.safeParse({ until: "2026-12-03T12:02" }).success).toBe(false);
    expect(schema.safeParse({ until: "2026-12-03T13:00" }).success).toBe(true);
    expect(schema.safeParse({ until: "2027-01-10T08:00" }).success).toBe(false);
  });
});

describe("dialog inputs (D4, D6.1)", () => {
  const uuid = "a1a1a1a1-0000-4000-8000-000000000001";
  it("escalation needs a supervisor and a reason", () => {
    expect(escalateInputSchema.safeParse({ targetUserId: "", reason: "Giảm giá" }).success).toBe(
      false,
    );
    expect(escalateInputSchema.safeParse({ targetUserId: uuid, reason: "  " }).success).toBe(false);
    expect(escalateInputSchema.safeParse({ targetUserId: uuid, reason: "Giảm giá" }).success).toBe(
      true,
    );
  });
  it("an internal question needs a person and a question (≤ 2000)", () => {
    const ok = { assigneeId: uuid, question: "Còn hàng?", contextId: "", wait: true };
    expect(askInternalInputSchema.safeParse({ ...ok, assigneeId: "" }).success).toBe(false);
    expect(askInternalInputSchema.safeParse({ ...ok, question: "x".repeat(2001) }).success).toBe(
      false,
    );
    expect(askInternalInputSchema.safeParse(ok).success).toBe(true);
  });
});

describe("shortcuts (D12.4)", () => {
  const key = (
    k: string,
    over: Partial<KeyboardEvent> = {},
    target: EventTarget | null = document.body,
  ) =>
    shortcutOf({
      key: k,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      target,
      ...over,
    });
  it("R / N / slash outside text fields; Ctrl or Cmd + Enter sends; Esc leaves", () => {
    expect(key("r")).toBe("reply");
    expect(key("N")).toBe("note");
    expect(key("/")).toBe("search");
    expect(key("Enter", { ctrlKey: true })).toBe("send");
    expect(key("Enter", { metaKey: true })).toBe("send");
    expect(key("Escape")).toBe("escape");
    expect(key("r", { ctrlKey: true })).toBeNull();
  });
  it("never steals typing: inputs, textareas, dialogs", () => {
    const input = document.createElement("textarea");
    expect(isTypingTarget(input)).toBe(true);
    expect(key("r", {}, input)).toBeNull();
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const inside = document.createElement("button");
    dialog.append(inside);
    expect(key("n", {}, inside)).toBeNull();
  });
});

describe("one row per customer (owner feedback 2026-12-04)", () => {
  const at = (hoursAgo: number) => new Date(NOW - hoursAgo * HOUR).toISOString();
  const row = (id: string, customerId: string, over: Record<string, unknown> = {}) =>
    chatConversationSchema.parse({ ...conversation, id, customerId, ...over });
  const contact = (name: string, hoursAgo: number) => ({
    id: `m-${name}`,
    conversationId: "x",
    seq: 1,
    kind: "TEXT",
    visibility: "CUSTOMER",
    senderType: "CUSTOMER",
    senderName: name,
    body: "Chào em",
    sentAt: at(hoursAgo),
  });

  it("groups by customer; sums unread; the latest message and the longest wait", () => {
    const groups = groupByCustomer(
      [
        row("a1", "A", {
          unread: 2,
          lastMessageAt: at(5),
          waitingOn: "SALES",
          waitingSince: at(5),
        }),
        row("b1", "B", { unread: 0, lastMessageAt: at(1) }),
        row("a2", "A", {
          unread: 1,
          lastMessageAt: at(2),
          waitingOn: "INTERNAL",
          waitingSince: at(30),
          lastMessage: contact("Lê Thị Hồng", 2),
        }),
        row("a3", "A", {
          unread: 4,
          lastMessageAt: at(3),
          waitingOn: "CUSTOMER",
          waitingSince: at(50),
        }),
      ],
      NOW,
    );
    // The BE order stands: A's first row (a1) was changed last, whatever B's last message says.
    expect(groups.map((g) => g.customerId)).toEqual(["A", "B"]);
    const a = groups.find((group) => group.customerId === "A");
    const b = groups.find((group) => group.customerId === "B");
    expect(a?.conversations.map((c) => c.id)).toEqual(["a1", "a2", "a3"]);
    expect(a?.unread).toBe(7);
    expect(a?.latest.id).toBe("a2");
    // Waiting on the customer is not the customer waiting on us: a3 is not the longest wait
    expect(a?.longestWaiting?.id).toBe("a2");
    expect(a?.contactName).toBe("Lê Thị Hồng");
    expect(b?.conversations).toHaveLength(1);
    expect(b?.unread).toBe(0);
    expect(b?.longestWaiting).toBeNull();
    expect(b?.contactName).toBeNull();
  });

  it("groups keep the BE order independently of waiting duration", () => {
    const groups = groupByCustomer(
      [
        row("c1", "C"),
        row("a1", "A", { waitingOn: "SALES", waitingSince: at(2) }),
        row("d1", "D"),
        row("b1", "B", { waitingOn: "SALES_CLAIM", waitingSince: at(9) }),
        row("a2", "A", { waitingOn: "CUSTOMER", waitingSince: at(40) }),
      ],
      NOW,
    );
    expect(groups.map((g) => g.customerId)).toEqual(["C", "A", "D", "B"]);
  });

  it("a snooze of mine hides the row until its time; someone else's does not", () => {
    expect(hiddenBySnooze({ snoozedUntil: at(-2), snoozedByMe: true }, NOW)).toBe(true);
    expect(hiddenBySnooze({ snoozedUntil: at(1), snoozedByMe: true }, NOW)).toBe(false);
    expect(hiddenBySnooze({ snoozedUntil: at(-2), snoozedByMe: null }, NOW)).toBe(true);
    expect(hiddenBySnooze({ snoozedUntil: at(-2), snoozedByMe: false }, NOW)).toBe(false);
    expect(hiddenBySnooze({ snoozedUntil: null, snoozedByMe: true }, NOW)).toBe(false);
  });

  it("'Chờ bạn': a Sales reply or claim not aimed at someone else", () => {
    const me = "u-me";
    expect(waitsOnMe({ waitingOn: "SALES", waitingFor: null }, me)).toBe(true);
    expect(waitsOnMe({ waitingOn: "SALES", waitingFor: { userId: me, name: "Lan" } }, me)).toBe(
      true,
    );
    expect(waitsOnMe({ waitingOn: "SALES", waitingFor: { userId: "u-2", name: "Quân" } }, me)).toBe(
      false,
    );
    expect(waitsOnMe({ waitingOn: "SALES_CLAIM", waitingFor: null }, me)).toBe(true);
    expect(waitsOnMe({ waitingOn: "INTERNAL", waitingFor: null }, me)).toBe(false);
    expect(waitsOnMe({ waitingOn: "CUSTOMER", waitingFor: null }, me)).toBe(false);
  });

  it("a customer's general and project conversations keep the BE order", () => {
    const ordered = customerConversationsOrder([
      row("p-tet", "A", { project: { id: "1", name: "Bao bì Tết" } }),
      row("g-old", "A", { lastMessageAt: at(9) }),
      row("p-ly", "A", { project: { id: "2", name: "Ánh dương ly" } }),
      row("g-new", "A", { lastMessageAt: at(1) }),
    ]);
    expect(ordered.map((c) => c.id)).toEqual(["p-tet", "g-old", "p-ly", "g-new"]);
  });

  it("an opened customer: the ones still going and the ended and merged ones apart, each in the BE order", () => {
    const { current, older } = splitCustomerConversations([
      row("closed-old", "A", { status: "CLOSED", lastMessageAt: at(40) }),
      row("p-tet", "A", { project: { id: "1", name: "Bao bì Tết" } }),
      row("merged", "A", { mergedIntoId: "g-new", lastMessageAt: at(20) }),
      row("g-new", "A", { lastMessageAt: at(1) }),
      row("resolved", "A", { status: "RESOLVED", lastMessageAt: at(5) }),
    ]);
    expect(current.map((c) => c.id)).toEqual(["p-tet", "g-new"]);
    expect(older.map((c) => c.id)).toEqual(["closed-old", "merged", "resolved"]);
  });
});
