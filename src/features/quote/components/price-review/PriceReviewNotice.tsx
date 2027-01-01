"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { NEXT_IN_QUEUE_LABELS } from "@/constants/labels-next-in-queue";

import { formatDateTime } from "@/lib/format/date";

import { NextInQueue } from "@/components/backoffice/NextInQueue";
import { NoticeStrip, NoticeStripActions } from "@/components/shared/NoticeStrip";

import { quoteNextStep } from "../detail/QuoteNextStep";
import { EditQuoteLink } from "../detail/strip-parts";
import { useNextPriceReview } from "./usePriceDecision";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

const N = QUOTE_PRICE_REVIEW_LABELS.notice;

/**
 * The latest price review of this revision (14 BR-10, B2.3), as Sales read it on the quote's strip:
 * - waiting: nothing here — the header and the lifecycle say so, and "Giá gửi duyệt" (`PriceReviewFacts`) has who, when
 *   and the deadline;
 * - approved: who, when, and the manager's note only when they chose to show it to Sales (the BE leaves `note` null
 *   otherwise) — the approval sent the quote to the customer, so it says until when their answer is awaited, and the way
 *   on is the chat (`action`);
 * - rejected: who, when, why — the draft is Sales' again: edit and send again (a new review), "Sửa báo giá";
 * - withdrawn: when — the same way back.
 * `decidedHere`: the manager has just answered on this page, so the strip also opens the next quote waiting for them.
 * A review of an earlier revision is not shown (the new revision is measured afresh).
 */
export function PriceReviewNotice({
  quote,
  action,
  decidedHere = false,
}: {
  quote: Quote;
  action?: ReactNode;
  decidedHere?: boolean;
}) {
  const review = quote.priceReview;
  const answered = review?.outcome === "APPROVED" || review?.outcome === "REJECTED";
  const next = useNextPriceReview(quote.id, decidedHere && answered);
  if (!review || review.revision !== quote.revision) return null;
  const decidedBy = review.decidedByName ?? N.someone;
  const decidedAt = review.decidedAt ? formatDateTime(review.decidedAt) : "—";
  const note = review.note ? (
    <span className="mt-1 block">
      <strong>{review.outcome === "APPROVED" ? N.note : N.reason}</strong>{" "}
      <span className="whitespace-pre-line">{review.note}</span>
    </span>
  ) : null;
  const actions = (
    <NoticeStripActions>
      {/* UI-only, Backend phải re-check: the draft is editable again once its review closed (BE
          QUOTE_PRICE_REVIEW_PENDING). */}
      {quote.status === "DRAFT" && !quote.priceReviewPending && (
        <EditQuoteLink quoteId={quote.id} />
      )}
      {action}
      <NextInQueue next={next} emptyLabel={NEXT_IN_QUEUE_LABELS.priceReviewEmpty} />
    </NoticeStripActions>
  );
  switch (review.outcome) {
    case "PENDING":
      return null;
    case "APPROVED":
      return (
        <NoticeStrip tone="positive" action={actions}>
          {N.approved(decidedBy, decidedAt)}
          {quote.status === "SENT" && ` ${quoteNextStep(quote)}`}
          {note}
        </NoticeStrip>
      );
    case "REJECTED":
      return (
        <NoticeStrip tone="danger" action={actions}>
          {N.rejected(decidedBy, decidedAt)}
          {note}
        </NoticeStrip>
      );
    case "WITHDRAWN":
      return (
        <NoticeStrip tone="info" action={actions}>
          {N.withdrawn(decidedAt)}
          {note}
        </NoticeStrip>
      );
  }
}
