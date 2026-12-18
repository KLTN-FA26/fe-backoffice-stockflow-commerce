import { describe, expect, it } from "vitest";

import { isReviewOverdue, priceReviewView } from "../components/price-review/price-review-view";

import type { PriceCheckLine, PriceReview, Quote } from "../types";

const line = (needsApproval: boolean): PriceCheckLine => ({
  lineNo: 1,
  sku: "SKU-1",
  cartons: 60,
  needsApproval,
  tiers: [],
});

const review = (over: Partial<PriceReview> = {}): PriceReview => ({
  id: "r1",
  revision: 2,
  outcome: "PENDING",
  submittedAt: "2026-11-12T05:00:00Z",
  submittedBy: null,
  submittedByName: null,
  dueAt: "2026-11-12T13:00:00Z",
  decidedAt: null,
  decidedBy: null,
  decidedByName: null,
  note: null,
  lines: [line(false)],
  ...over,
});

const quote = (over: Record<string, unknown>) =>
  ({
    status: "DRAFT",
    revision: 2,
    priceReviewPending: false,
    priceReview: null,
    priceCheck: {
      needsApproval: true,
      ready: true,
      snapshot: false,
      lines: [line(true)],
      plateFees: [],
    },
    ...over,
  }) as unknown as Quote;

describe("priceReviewView", () => {
  it("a waiting review is shown even when only a plate fee sent it (its goods lines all pass)", () => {
    const view = priceReviewView(quote({ priceReviewPending: true, priceReview: review() }));
    expect(view).toMatchObject({ mode: "review", pending: true, approved: false });
  });

  it("an approval of this revision is shown on a sent quote; one of an earlier revision is not", () => {
    expect(
      priceReviewView(quote({ status: "SENT", priceReview: review({ outcome: "APPROVED" }) })),
    ).toMatchObject({ mode: "review", approved: true });
    expect(
      priceReviewView(
        quote({ status: "SENT", priceReview: review({ outcome: "APPROVED", revision: 1 }) }),
      ),
    ).toBeNull();
  });

  it("a rejected draft falls back to its live check; an all-passing check shows nothing", () => {
    expect(priceReviewView(quote({ priceReview: review({ outcome: "REJECTED" }) }))).toMatchObject({
      mode: "check",
      willNeedApproval: true,
    });
    expect(
      priceReviewView(
        quote({ priceCheck: { needsApproval: false, lines: [line(false)], plateFees: [] } }),
      ),
    ).toBeNull();
  });
});

describe("isReviewOverdue", () => {
  const now = Date.parse("2026-11-12T14:00:00Z");
  it("only a waiting review past its deadline", () => {
    expect(isReviewOverdue(review(), now)).toBe(true);
    expect(isReviewOverdue(review({ dueAt: "2026-11-12T15:00:00Z" }), now)).toBe(false);
    expect(isReviewOverdue(review({ outcome: "APPROVED" }), now)).toBe(false);
    expect(isReviewOverdue(review({ dueAt: null }), now)).toBe(false);
  });
});
