import { describe, expect, it } from "vitest";

import {
  designWaitNote,
  messageNotSentText,
  offersConfirmRequest,
  quoteRequestView,
} from "../selectors";

import type { ChatCard } from "../schemas";

const card = (payload: Record<string, unknown>) => ({ payload }) as unknown as ChatCard;

describe("quoteRequestView: project request card (BE #451)", () => {
  it("reads 'approved x/y', each line's return reason and the close reason", () => {
    const view = quoteRequestView(
      card({
        scope: "PROJECT",
        projectName: "Bộ ly Tết",
        status: "CLOSED",
        approvedCount: 1,
        lineCount: 2,
        closeReason: "Khách chưa sửa",
        lines: [
          { designName: "Ly A", cartons: 10, designStatus: "APPROVED" },
          { designName: "Ly B", cartons: 5, designStatus: "DRAFT", returnReason: "Logo sát mép" },
        ],
      }),
    );
    expect(view).toMatchObject({ approvedCount: 1, lineCount: 2, closeReason: "Khách chưa sửa" });
    expect(view.lines[1]?.returnReason).toBe("Logo sát mép");
  });

  it("counts the lines when an older card has no lineCount, and has no x/y for a design card", () => {
    const project = quoteRequestView(
      card({
        scope: "PROJECT",
        lines: [{ designName: "Ly A", cartons: 1, designStatus: "DRAFT" }],
      }),
    );
    expect(project).toMatchObject({ approvedCount: null, lineCount: 1 });
    expect(quoteRequestView(card({ designName: "Ly A", cartons: 3 }))).toMatchObject({
      approvedCount: null,
      lineCount: null,
    });
  });
});

describe("legacy design quote request card (BE PR #560: quote by project only)", () => {
  const offered = (payload: Record<string, unknown>) =>
    ({
      payload: { requestId: "qr-1", ...payload },
      staffActions: ["CONFIRM_REQUEST"],
    }) as unknown as ChatCard;

  it("offers 'Chốt yêu cầu' on a PROJECT card only, even when a DESIGN card still lists CONFIRM_REQUEST", () => {
    expect(offersConfirmRequest(offered({ scope: "PROJECT", lines: [] }))).toBe(true);
    expect(offersConfirmRequest(offered({ scope: "DESIGN", designStatus: "APPROVED" }))).toBe(
      false,
    );
    expect(
      offersConfirmRequest({
        payload: { scope: "PROJECT" },
        staffActions: [],
      } as unknown as ChatCard),
    ).toBe(false);
  });

  it("never offers the removed CREATE_QUOTE (HOP-DONG-API §6.9)", () => {
    expect(
      offersConfirmRequest({
        payload: { scope: "PROJECT", requestId: "qr-1" },
        staffActions: ["CREATE_QUOTE"],
      } as unknown as ChatCard),
    ).toBe(false);
  });

  it("hides 'Chốt yêu cầu' while the customer's merge into a quote is PENDING (pricing round 2 item 12)", () => {
    const merging = (state: string) => offered({ scope: "PROJECT", lines: [], merge: { state } });
    expect(offersConfirmRequest(merging("PENDING"))).toBe(false);
    expect(offersConfirmRequest(merging("REJECTED"))).toBe(true);
  });

  it("has no waiting note on a DESIGN card; a PROJECT card waits while a line is not approved", () => {
    expect(designWaitNote(quoteRequestView(card({ designStatus: "PENDING_REVIEW" })))).toBeNull();
    expect(
      designWaitNote(
        quoteRequestView(card({ scope: "PROJECT", lines: [{ designStatus: "PENDING_REVIEW" }] })),
      ),
    ).toBe("Chưa duyệt");
    expect(
      designWaitNote(
        quoteRequestView(card({ scope: "PROJECT", lines: [{ designStatus: "APPROVED" }] })),
      ),
    ).toBeNull();
  });
});

describe("messageNotSentText (BE 201 messageNotSent, pricing round 2 item 8)", () => {
  it("NOT_ASSIGNEE names who answers; another reason says the message was not sent; none → null", () => {
    expect(
      messageNotSentText({ messageNotSent: "NOT_ASSIGNEE", assignedAgentName: "Lan" }),
    ).toMatch(/do Lan phụ trách, nên tin bạn nhập chưa gửi/);
    expect(messageNotSentText({ messageNotSent: "NOT_ASSIGNEE", assignedAgentName: null })).toMatch(
      /do người khác phụ trách/,
    );
    expect(messageNotSentText({ messageNotSent: "SOMETHING", assignedAgentName: "Lan" })).toMatch(
      /^Tin bạn nhập chưa gửi cho khách/,
    );
    expect(messageNotSentText({ messageNotSent: null, assignedAgentName: "Lan" })).toBeNull();
  });
});
