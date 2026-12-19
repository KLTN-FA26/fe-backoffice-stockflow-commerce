"use client";

import { RefreshCw } from "lucide-react";

import { QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_DEAL_LABELS as L, QUOTE_DEAL_REQUEST_STATUS } from "@/constants/labels-quote-deal";

import { useCan } from "@/lib/auth";

import { quoteErrorMessage } from "@/features/quote/errors";
import { useRebaseQuote } from "@/features/quote/mutations";

import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import type { Quote } from "@/features/quote/types";

/**
 * A newer revision of the quote's pricing request (HOP-DONG-API 2026-12-18 §6.3, §6.6): after "changes requested" or an
 * absorbed merge ask, Sales resend the request; once it is COSTED the DRAFT takes it ("rebase", prices of SKUs still on it
 * kept). While it is still being priced the notice only says so. A quote whose request was superseded cannot be sent until
 * then (409 QUOTE_PRICING_REQUEST_SUPERSEDED). UI-only gating: Backend phải re-check (`Quote.rebase`).
 */
export function QuoteRebaseNotice({ quote }: { quote: Quote }) {
  const canUpdate = useCan(QUOTE_PERMISSIONS.update);
  const rebase = useRebaseQuote();
  const request = quote.pricingRequest;
  const pending = request?.pendingRevision ?? null;
  const superseded = request?.status === QUOTE_DEAL_REQUEST_STATUS.SUPERSEDED;
  if (!request || (!pending && !superseded)) return null;
  const costed = pending?.status === QUOTE_DEAL_REQUEST_STATUS.COSTED;
  const canTake =
    costed && canUpdate && quote.status === "DRAFT" && !quote.priceReviewPending && !!pending;
  return (
    <Notice tone="warning" live={rebase.isError}>
      <span className="flex flex-wrap items-center gap-2">
        <span>
          {pending
            ? costed
              ? L.pending.costed(pending.revisionNo)
              : L.pending.waiting(pending.revisionNo)
            : L.superseded}
        </span>
        {canTake && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1.5"
            disabled={rebase.isPending}
            onClick={() =>
              rebase.mutate({ id: quote.id, version: quote.version, pricingRequestId: pending.id })
            }
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {L.pending.take}
          </Button>
        )}
        {rebase.isError && (
          <span role="alert" className="text-danger text-xs">
            {quoteErrorMessage(rebase.error)}
          </span>
        )}
      </span>
    </Notice>
  );
}
