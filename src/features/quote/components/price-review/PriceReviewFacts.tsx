"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { InlineFacts } from "@/components/shared/ObjectPage";
import { StatusTag } from "@/components/shared/StatusTag";

import { isReviewOverdue } from "./price-review-view";

import type { PriceReview } from "@/features/quote/types";

const F = QUOTE_PRICE_REVIEW_LABELS.facts;

/**
 * Who sent the prices for review, when, and by when the Sales Manager should answer (BE `PriceReview.submittedByName`,
 * `submittedAt`, `dueAt`); once decided, who and when. A waiting review past its deadline says "Quá hạn" in words.
 * Sales give no reason when they send (BE `POST /sending` takes only the version), so there is none to show.
 */
export function PriceReviewFacts({ review }: { review: PriceReview }) {
  const decided = review.outcome !== "PENDING";
  return (
    <InlineFacts
      label={F.label}
      facts={[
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
