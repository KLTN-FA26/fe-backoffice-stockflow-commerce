"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { InlineFacts } from "@/components/shared/ObjectPage";
import { StatusTag } from "@/components/shared/StatusTag";

import { isReviewOverdue } from "./price-review-view";

import type { PriceReview } from "@/features/quote/types";

const F = QUOTE_PRICE_REVIEW_LABELS.facts;

/**
 * Who sent the prices for review, when, and by when the Sales Manager should answer (BE `PriceReview.submittedByName`,
 * `submittedAt`, `dueAt`); once decided, who and when. A waiting review past its deadline says "Quá hạn" in words.
 * Sales give no reason when they send (BE `POST /sending` takes only the version), so there is none to show.
 * `total`: the quote's total for the one deciding, whose panel stands above the lines and the totals.
 */
export function PriceReviewFacts({
  review,
  total,
}: {
  review: PriceReview;
  total?: number | null;
}) {
  const decided = review.outcome !== "PENDING";
  return (
    <InlineFacts
      label={F.label}
      facts={[
        [F.total, total == null ? null : formatMoney(total, "VND")],
        [F.submittedBy, review.submittedByName ?? QUOTE_PRICE_REVIEW_LABELS.notice.someone],
        [F.submittedAt, formatDateTime(review.submittedAt)],
        [
          F.dueAt,
          review.dueAt && !decided ? (
            <span className="inline-flex items-center gap-1.5">
              {formatDateTime(review.dueAt)}
              {isReviewOverdue(review) && (
                <StatusTag tone="danger">{QUOTE_PRICE_REVIEW_LABELS.notice.overdue}</StatusTag>
              )}
            </span>
          ) : null,
        ],
        [F.decidedBy, decided ? review.decidedByName : null],
        [F.decidedAt, decided && review.decidedAt ? formatDateTime(review.decidedAt) : null],
      ]}
    />
  );
}
