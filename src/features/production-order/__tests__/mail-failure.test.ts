import { describe, expect, it } from "vitest";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_STATUSES } from "@/constants";
import { PRODUCTION_MAIL } from "@/constants/production";
import { PRODUCTION_MAIL_TYPES } from "@/constants/production-samples";

import { formatDateTime } from "@/lib/format/date";

import {
  latestMailAttempts,
  mailCanResend,
  mailFailureNotices,
  mailRetryPending,
  orderMailNote,
} from "../mail-selectors";

import type { DispatchMessage, ProductionOrderDispatch } from "../types";

const L = PRODUCTION_LABELS.dispatch;
const attempt = (
  message: string,
  generation = 0,
  attemptNumber = 5,
  status = "FAILED",
  extra: Partial<DispatchMessage> = {},
): DispatchMessage => ({ message, status, attemptNumber, generation, ...extra });
const dispatch = (items: DispatchMessage[]): ProductionOrderDispatch => ({
  channel: "EMAIL",
  slip: null,
  messages: {
    items,
    page: 0,
    size: 20,
    totalElements: items.length,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
});

describe("mailFailureNotices — message type × status", () => {
  describe.each([
    PRODUCTION_MAIL.sent,
    PRODUCTION_MAIL.sampleApproved,
    PRODUCTION_MAIL.stopped,
    "unknown",
  ])("%s", (message) => {
    it.each(PRODUCTION_ORDER_STATUSES)("%s", (status) => {
      const notices = mailFailureNotices(dispatch([attempt(message)]), status);
      if (message === PRODUCTION_MAIL.sampleApproved)
        expect(notices).toEqual([
          { text: L.sampleApprovalMailFailed, tone: "warning", canResend: true },
        ]);
      else if (message === PRODUCTION_MAIL.stopped)
        expect(notices).toEqual([{ text: L.stoppedMailFailed, tone: "warning", canResend: false }]);
      else if (message === PRODUCTION_MAIL.sent && status === "SENT")
        expect(notices).toEqual([{ text: L.mailFailed, tone: "warning", canResend: true }]);
      else expect(notices).toEqual([]);
    });
  });
  it("ACCEPTED: a failed order mail is only the dispatch tab's neutral note", () => {
    const data = dispatch([
      attempt(PRODUCTION_MAIL.sent, 0, 1, "SENT"),
      attempt(PRODUCTION_MAIL.sent, 1),
    ]);
    expect(mailFailureNotices(data, "ACCEPTED")).toEqual([]);
    expect(orderMailNote(data, "ACCEPTED")).toBe(L.lastOrderMailFailed);
    expect(orderMailNote(data, "SENT")).toBeNull();
  });
  it("latest retry succeeds: no banner", () => {
    const data = dispatch([
      attempt(PRODUCTION_MAIL.sampleApproved),
      attempt(PRODUCTION_MAIL.sampleApproved, 0, 6, "SENT"),
    ]);
    expect(mailFailureNotices(data, "SENT")).toEqual([]);
  });
  it("missing dispatch or PDF: no banner", () => {
    expect(mailFailureNotices(undefined, "SENT")).toEqual([]);
    expect(mailFailureNotices({ ...dispatch([]), channel: "PDF" }, "SENT")).toEqual([]);
  });
});

describe("independent mail streams", () => {
  it("new pending generation disables resend until delivery settles", () => {
    const data = dispatch([
      attempt(PRODUCTION_MAIL.sampleApproved, 0, 5),
      attempt(PRODUCTION_MAIL.sampleApproved, 1, 1, "PENDING"),
    ]);
    expect(mailCanResend(data)).toBe(false);
    expect(mailFailureNotices(data, "IN_PRODUCTION")).toEqual([]);
  });
  it("order generation 8 cannot hide failed sample generation 0", () => {
    const data = dispatch([
      attempt(PRODUCTION_MAIL.sent, 8, 5, "SENT"),
      attempt(PRODUCTION_MAIL.sampleApproved, 0, 5),
    ]);
    expect(mailFailureNotices(data, "IN_PRODUCTION")).toEqual([
      { text: L.sampleApprovalMailFailed, tone: "warning", canResend: true },
    ]);
  });
  it("new generation wins over retry count only within its type", () => {
    const data = dispatch([
      attempt(PRODUCTION_MAIL.sent, 0, 5),
      attempt(PRODUCTION_MAIL.sent, 1, 1, "SENT"),
      attempt(PRODUCTION_MAIL.sampleApproved, 0, 2),
    ]);
    expect(latestMailAttempts(data).get(PRODUCTION_MAIL_TYPES.sent)?.status).toBe("SENT");
    expect(mailFailureNotices(data, "SENT")[0]?.text).toBe(L.sampleApprovalMailRetrying);
    expect(mailRetryPending(data)).toBe(true);
  });
  it.each([1, 2, 3, 4])("failure %i says automatic retry without resend", (n) => {
    expect(mailFailureNotices(dispatch([attempt(PRODUCTION_MAIL.sent, 0, n)]), "SENT")).toEqual([
      { text: L.mailRetrying, tone: "info", canResend: false },
    ]);
  });
  it.each(["SENT", "SKIPPED", "FUTURE_STATUS"])("latest %s clears a prior failure", (status) => {
    expect(
      mailFailureNotices(
        dispatch([
          attempt(PRODUCTION_MAIL.sampleApproved),
          attempt(PRODUCTION_MAIL.sampleApproved, 1, 1, status),
        ]),
        "IN_PRODUCTION",
      ),
    ).toEqual([]);
  });
});

describe("BE gaveUp / nextAttemptAt (optional fields)", () => {
  it("gaveUp before the 5th attempt is final: error + resend", () => {
    const data = dispatch([attempt(PRODUCTION_MAIL.sent, 0, 2, "FAILED", { gaveUp: true })]);
    expect(mailFailureNotices(data, "SENT")).toEqual([
      { text: L.mailFailed, tone: "warning", canResend: true },
    ]);
    expect(mailRetryPending(data)).toBe(false);
    expect(mailCanResend(data)).toBe(true);
  });
  it("gaveUp false at the 5th attempt still says retrying", () => {
    const data = dispatch([attempt(PRODUCTION_MAIL.sent, 0, 5, "FAILED", { gaveUp: false })]);
    expect(mailFailureNotices(data, "SENT")[0]).toMatchObject({ tone: "info", canResend: false });
    expect(mailCanResend(data)).toBe(false);
  });
  it("nextAttemptAt is appended to the retrying text", () => {
    const at = "2026-12-03T10:00:00Z";
    const data = dispatch([
      attempt(PRODUCTION_MAIL.sampleApproved, 0, 2, "FAILED", { nextAttemptAt: at }),
    ]);
    expect(mailFailureNotices(data, "IN_PRODUCTION")[0]?.text).toBe(
      `${L.sampleApprovalMailRetrying} ${L.retryNext(formatDateTime(at))}`,
    );
  });
});

describe("BE latest[] (unpaged, one per mailType)", () => {
  it("latest[] wins over the history page", () => {
    const data = {
      ...dispatch([attempt(PRODUCTION_MAIL.sent, 0, 5, "SENT")]),
      latest: [attempt(PRODUCTION_MAIL.sent, 1, 1, "FAILED", { mailType: "SENT", gaveUp: true })],
    };
    expect(mailFailureNotices(data, "SENT")).toEqual([
      { text: L.mailFailed, tone: "warning", canResend: true },
    ]);
  });
  it("empty latest[] means nothing attempted: no banner even if the page has a failure", () => {
    const data = { ...dispatch([attempt(PRODUCTION_MAIL.sent)]), latest: [] };
    expect(mailFailureNotices(data, "SENT")).toEqual([]);
    expect(mailCanResend(data)).toBe(true);
  });
});
