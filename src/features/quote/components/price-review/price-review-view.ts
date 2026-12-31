import { isExpired } from "@/features/quote/selectors";

import type { PriceCheckLine, PriceReview, Quote } from "@/features/quote/types";

export interface PriceReviewView {
  /** `review`: the figures of this revision's submission; `check`: a draft's live check before it is sent. */
  mode: "review" | "check";
  review: PriceReview | null;
  approved: boolean;
  pending: boolean;
  lines: readonly PriceCheckLine[];
  /** A live check whose send would wait for the Sales Manager. */
  willNeedApproval: boolean;
}

/**
 * What the price section of a quote shows (14 BR-10, GIAO-DIEN §2.2), or null for nothing:
 * - a draft waiting for review → its submission (`priceReview.lines`), what the Sales Manager decides on — even when only
 *   a plate fee sent it (its goods lines then all pass);
 * - this revision approved (draft or sent) → the figures it was approved on;
 * - a draft not sent for review → the live check, only when a line needs approval (an all-passing check is already the
 *   chip column of the lines table);
 * - a review of an earlier revision, or one rejected / withdrawn on a quote since sent, is not shown.
 */
export function priceReviewView(quote: Quote): PriceReviewView | null {
  const draft = quote.status === "DRAFT";
  const own = quote.priceReview?.revision === quote.revision ? quote.priceReview : null;
  const approved = own?.outcome === "APPROVED";
  const pending = draft && quote.priceReviewPending && own?.outcome === "PENDING";
  if (own && (pending || approved))
    return {
      mode: "review",
      review: own,
      approved,
      pending,
      lines: own.lines,
      willNeedApproval: false,
    };
  if (!draft || quote.priceReviewPending || !quote.priceCheck) return null;
  const lines = quote.priceCheck.lines;
  if (!lines.some((line) => line.needsApproval)) return null;
  return {
    mode: "check",
    review: null,
    approved: false,
    pending: false,
    lines,
    willNeedApproval: quote.priceCheck.needsApproval,
  };
}

/**
 * Whether the page's one strip speaks of this revision's price review: it waits, it sent the quote to a customer who has not
 * answered yet, or it is why the draft is back in Sales' hands. Once the customer has answered or the quote has ended the
 * strip says that, and the approval, with its note, is read with its figures ("Giá đã duyệt").
 */
export function reviewOnStrip(quote: Quote): boolean {
  const review = quote.priceReview;
  if (!review || review.revision !== quote.revision) return false;
  if (review.outcome === "PENDING") return quote.priceReviewPending;
  if (quote.status === "DRAFT") return true;
  return review.outcome === "APPROVED" && quote.status === "SENT" && !isExpired(quote.validUntil);
}

/** A waiting review past its `dueAt` (the Sales Manager should have answered). */
export function isReviewOverdue(review: PriceReview | null, now: number = Date.now()): boolean {
  return review?.outcome === "PENDING" && !!review.dueAt && Date.parse(review.dueAt) < now;
}
