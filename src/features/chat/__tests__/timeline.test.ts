import { describe, expect, it } from "vitest";

import { buildTimeline, customerReadSeq, eventText } from "../timeline";
import { chatLogEntrySchema, chatMessageSchema } from "../schemas";

const message = (seq: number, sentAt: string, over: Record<string, unknown> = {}) =>
  chatMessageSchema.parse({
    id: `m-${seq}`,
    conversationId: "c-1",
    seq,
    kind: "TEXT",
    visibility: "CUSTOMER",
    senderType: "AGENT",
    senderName: "Nguyễn Thị Lan",
    body: `tin ${seq}`,
    sentAt,
    ...over,
  });

const event = (id: string, at: string, over: Record<string, unknown> = {}) =>
  chatLogEntrySchema.parse({
    id,
    type: "STATUS_CHANGED",
    actorName: "Nguyễn Thị Lan",
    at,
    ...over,
  });

const NOW = new Date("2026-12-03T05:00:00Z");

describe("eventText (D12.2)", () => {
  it("names the actor by given name and the status in D1 words", () => {
    expect(eventText(event("e", "2026-12-03T02:50:00Z", { to: "WAITING_ON_INTERNAL" }))).toBe(
      "Lan chuyển trạng thái sang «Chờ bộ phận khác»",
    );
  });

  it("merge lines say which side; the system speaks as 'Hệ thống'; unshown types are left out", () => {
    expect(
      eventText(event("e", "2026-12-03T02:50:00Z", { type: "MERGED", detail: { into: "x" } })),
    ).toBe("Lan gộp hội thoại này vào hội thoại khác");
    expect(
      eventText(event("e", "2026-12-03T02:50:00Z", { type: "QUEUED", actorType: "SYSTEM" })),
    ).toBe("Hội thoại vào hàng chờ");
    expect(eventText(event("e", "2026-12-03T02:50:00Z", { type: "FIRST_RESPONSE" }))).toBeNull();
  });
});

describe("MESSAGE_MOVED (BE ChatMessageMoves)", () => {
  it("source line: moved to the project thread; target line: moved from the customer's thread, with who did it", () => {
    const moved = (detail: Record<string, unknown>) =>
      eventText(event("e", "2026-12-03T02:50:00Z", { type: "MESSAGE_MOVED", detail }));
    expect(moved({ projectId: "p", toConversation: "c-2", copy: "m-9" })).toBe(
      "Tin được chuyển đến hội thoại dự án bởi Lan",
    );
    expect(moved({ fromConversation: "c-1", original: "m-1" })).toBe(
      "Tin được chuyển từ hội thoại chung của khách bởi Lan",
    );
  });
});

describe("buildTimeline (D12.2, D12.3, D7)", () => {
  it("interleaves log lines with messages by time and puts a day separator before each Vietnam day", () => {
    const items = buildTimeline(
      [
        message(1, "2026-12-02T02:00:00Z", { senderType: "CUSTOMER" }),
        message(2, "2026-12-03T02:00:00Z"),
      ],
      [event("e-1", "2026-12-03T01:00:00Z", { to: "ACTIVE" })],
      [],
      [],
      NOW,
    );
    expect(items.map((item) => item.kind)).toEqual(["day", "message", "day", "event", "message"]);
    expect(items[0]).toMatchObject({ label: "Hôm qua" });
    expect(items[2]).toMatchObject({ label: "Hôm nay" });
  });

  it("puts 'Khách đã xem' right after the last customer-visible staff message the customer read", () => {
    const messages = [
      message(1, "2026-12-03T01:00:00Z"),
      message(2, "2026-12-03T01:05:00Z", { kind: "INTERNAL_NOTE", visibility: "STAFF" }),
      message(3, "2026-12-03T01:10:00Z"),
    ];
    const markers = [{ userId: "cust", side: "CUSTOMER", seq: 2, at: "2026-12-03T01:20:00Z" }];
    expect(customerReadSeq(markers)).toBe(2);
    const kinds = buildTimeline(messages, [], markers, [], NOW).map((item) =>
      item.kind === "message" ? item.message.seq : item.kind,
    );
    expect(kinds).toEqual(["day", 1, "seen", 2, 3]);
  });

  it("no marker of the customer: no seen line", () => {
    const kinds = buildTimeline([message(1, "2026-12-03T01:00:00Z")], [], null, [], NOW).map(
      (i) => i.kind,
    );
    expect(kinds).not.toContain("seen");
  });

  it("a merged source's block sits where it was merged", () => {
    const items = buildTimeline(
      [message(1, "2026-12-03T01:00:00Z"), message(2, "2026-12-03T03:00:00Z")],
      [],
      [],
      [
        {
          id: "src",
          subject: "Hỏi phí ship",
          mergedAt: "2026-12-03T02:00:00Z",
          lastSeq: 4,
          createdAt: null,
        },
      ],
      NOW,
    );
    expect(items.map((item) => item.kind)).toEqual(["day", "message", "merged", "message"]);
  });
});
