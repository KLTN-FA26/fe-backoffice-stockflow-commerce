"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS, QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { DETAIL_ACTION_CLASS } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { isReviewOverdue } from "./price-review-view";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

const N = QUOTE_PRICE_REVIEW_LABELS.notice;

function Line({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <span className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="min-w-0">{children}</span>
      {action}
    </span>
  );
}

/**
 * The latest price review of this revision (14 BR-10, B2.3), as Sales read it on the quote's strip:
 * - waiting: who sent it, when, the deadline (`dueAt`, "Quá hạn" once past);
 * - approved: who, when, and the manager's note only when they chose to show it to Sales (the BE leaves `note` null
 *   otherwise) — the approval sent the quote to the customer, nothing is left for Sales to do here;
 * - rejected: who, when, why — the draft is Sales' again: edit and send again (a new review), "Sửa báo giá";
 * - withdrawn: when — the same way back.
 * A review of an earlier revision is not shown (the new revision is measured afresh).
 */
export function PriceReviewNotice({ quote }: { quote: Quote }) {
  const canEdit = useCan(QUOTE_PERMISSIONS.update);
  const review = quote.priceReview;
  if (!review || review.revision !== quote.revision) return null;
  const submittedBy = review.submittedByName ?? N.someone;
  const decidedBy = review.decidedByName ?? N.someone;
  const decidedAt = review.decidedAt ? formatDateTime(review.decidedAt) : "—";
  const note = review.note ? (
    <span className="mt-1 block">
      <strong>{review.outcome === "APPROVED" ? N.note : N.reason}</strong>{" "}
      <span className="whitespace-pre-line">{review.note}</span>
    </span>
  ) : null;
  // UI-only, Backend phải re-check: the draft is editable again once its review closed (BE QUOTE_PRICE_REVIEW_PENDING).
  const editLink = quote.status === "DRAFT" && !quote.priceReviewPending && canEdit && (
    <Button
      asChild
      size="sm"
      variant="outline"
      className={`${DETAIL_ACTION_CLASS.outline} w-auto shrink-0 gap-1.5`}
    >
      <Link href={ADMIN_ROUTES.quotes.edit(quote.id)}>
        <Pencil className="size-3.5" aria-hidden="true" /> {N.editQuote}
      </Link>
    </Button>
  );
  switch (review.outcome) {
    case "PENDING":
      // Only while the quote itself says it waits (the BE keeps the flag on the quote); trust the quote's flag
      return quote.priceReviewPending ? (
        // One line: who sent it and when, the deadline beside it.
        <Notice tone="info">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {N.pending(submittedBy, formatDateTime(review.submittedAt))}
            {review.dueAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>{N.due(formatDateTime(review.dueAt))}</span>
                {isReviewOverdue(review) && <StatusTag tone="danger">{N.overdue}</StatusTag>}
              </>
            )}
          </span>
        </Notice>
      ) : null;
    case "APPROVED":
      return (
        <Notice tone="positive">
          {N.approved(decidedBy, decidedAt)}
          {note}
        </Notice>
      );
    case "REJECTED":
      return (
        <Notice tone="danger">
          <Line action={editLink}>
            {N.rejected(decidedBy, decidedAt)}
            {note}
          </Line>
        </Notice>
      );
    case "WITHDRAWN":
      return (
        <Notice tone="info">
          <Line action={editLink}>
            {N.withdrawn(decidedAt)}
            {note}
          </Line>
        </Notice>
      );
  }
}
