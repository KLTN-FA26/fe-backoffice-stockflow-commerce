"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { PRICE_REVIEW_FIGURES_AT_LABELS } from "@/constants/labels-quote-costing";
import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { usePriceReviewMargins } from "@/features/quote/price-review-queries";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { MarginTable } from "./MarginTable";
import { PlateFeeMarginTable } from "./PlateFeeMarginTable";
import { PriceCheckTable } from "./PriceCheckTable";

import type { PriceCheckLine } from "@/features/quote/types";

const M = QUOTE_PRICE_REVIEW_LABELS.margins;

/**
 * The review's figures for a reader holding `sales-quote-price-approvals:APPROVE` (`GET /quotes/{id}/price-review/margins`):
 * which moment they are of (NOW while waiting — what approving freezes, D1 —, APPROVAL, SUBMISSION), a "Dưới giá vốn"
 * tag when a break or fee is under its cost, "Thiếu giá vốn" while a waiting review has a break with no cost now
 * (approving is refused). While it loads, a skeleton; when it fails, the error and the submission's own table so the
 * decision still has figures to read.
 */
export function PriceReviewMarginsBlock({
  quoteId,
  fallbackLines,
  approved,
}: {
  quoteId: string;
  fallbackLines: readonly PriceCheckLine[];
  approved: boolean;
}) {
  const query = usePriceReviewMargins(quoteId, true);
  if (query.isPending)
    return (
      <div aria-busy="true" aria-label={M.loading} className="space-y-2">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  // Backend phải re-check: a 403 (grant withdrawn meanwhile) reads as a reader without margins — no cost columns at all.
  if (query.isError && query.error instanceof ApiError && query.error.status === 403)
    return <PriceCheckTable lines={fallbackLines} approved={approved} />;
  if (query.isError)
    return (
      <div className="space-y-3">
        <Notice tone="danger">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>{localizedServerErrorMessage(query.error, {}, M.loadError)}</span>
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              {M.retry}
            </Button>
          </span>
        </Notice>
        <PriceCheckTable lines={fallbackLines} approved={approved} />
      </div>
    );
  const margins = query.data;
  const figuresAt = margins.figuresAt === "UNKNOWN" ? null : margins.figuresAt;
  return (
    <div className="space-y-3">
      <p className="text-ink-secondary flex flex-wrap items-center gap-2 text-xs">
        {figuresAt && (
          <span>
            {M.figuresAt}:{" "}
            <span className="text-ink-primary font-medium">
              {PRICE_REVIEW_FIGURES_AT_LABELS[figuresAt]}
            </span>
          </span>
        )}
        {margins.belowCost && <StatusTag tone="danger">{M.belowCost}</StatusTag>}
        {!margins.ready && <StatusTag tone="warning">{M.notReady}</StatusTag>}
      </p>
      <MarginTable lines={margins.lines} />
      <PlateFeeMarginTable fees={margins.plateFees} />
    </div>
  );
}
