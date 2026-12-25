/**
 * What a customer's quote request says about itself. The BE closes it the moment Sales confirms it for pricing
 * (`closedOutcome` QUOTED, no quote yet): the screen then names the step its pricing request stands at, not "closed".
 */
import { describe, expect, it } from "vitest";

import { drawnQuote, requestState } from "../selectors";

import type { ProjectQuoteRequest } from "../types";

type Row = Pick<
  ProjectQuoteRequest,
  "status" | "closedOutcome" | "quoteId" | "quoteNumber" | "pricingRequest"
>;

const row = (patch: Partial<Row> = {}): Row => ({
  status: "CLOSED",
  closedOutcome: null,
  quoteId: null,
  quoteNumber: null,
  pricingRequest: null,
  ...patch,
});

const pricing = (status: string) => ({ id: "PR-1", requestNumber: "YCG-1", status });

describe("requestState", () => {
  it("waits for Sales while it is open", () => {
    expect(requestState(row({ status: "OPEN" }))).toEqual({ tone: "warning", label: "Đang mở" });
  });

  it.each([
    ["AWAITING_ROUTE", "Chờ xác nhận đáp ứng"],
    ["AWAITING_COST", "Chờ giá vốn"],
    ["COSTED", "Đã có giá"],
    ["RETURNED", "Trả lại"],
    ["CANCELLED", "Đã huỷ"],
  ])("confirmed for pricing (%s): says the pricing request's own step", (status, label) => {
    const state = requestState(row({ closedOutcome: "QUOTED", pricingRequest: pricing(status) }));
    expect(state.label).toBe(label);
  });

  it("has a quote: that is the outcome, whatever its pricing request says", () => {
    const quoted = row({
      closedOutcome: "QUOTED",
      quoteId: "Q-1",
      quoteNumber: "QT-1",
      pricingRequest: pricing("QUOTED"),
    });
    expect(requestState(quoted)).toEqual({ tone: "positive", label: "Đã báo giá" });
    expect(drawnQuote(quoted)).toEqual({ id: "Q-1", number: "QT-1" });
  });

  it("closed by Sales with no quote, even when its pricing request was cancelled first", () => {
    const closed = row({ closedOutcome: "CLOSED_BY_STAFF", pricingRequest: pricing("CANCELLED") });
    expect(requestState(closed)).toEqual({ tone: "muted", label: "Đóng không báo giá" });
  });

  it("emptied by the customer, merged, or an unknown pricing step: closed, nothing guessed", () => {
    expect(requestState(row()).label).toBe("Đã đóng");
    // The schema reads the BE's MERGED as null: the merge line names the quote
    expect(requestState(row({ quoteId: "Q-1" })).label).toBe("Đã đóng");
    expect(
      requestState(row({ closedOutcome: "QUOTED", pricingRequest: pricing("SOMETHING_NEW") }))
        .label,
    ).toBe("Đã đóng");
  });

  it("a merged request names the quote it went into on its merge line, not as its own", () => {
    expect(drawnQuote(row({ quoteId: "Q-1" }))).toBeNull();
  });
});
