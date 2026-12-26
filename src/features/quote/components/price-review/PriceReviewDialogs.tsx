"use client";

import { QUOTE_PRICE_REVIEW_LABELS, QUOTE_PRICE_REVIEW_LIMITS } from "@/constants";
import {
  useRejectQuotePrice,
  useWithdrawQuotePriceReview,
} from "@/features/quote/price-review-mutations";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { ApprovePriceDialog } from "./ApprovePriceDialog";
import { PriceDecisionFacts } from "./PriceDecisionFacts";
import { closesReviewDialog } from "./price-review-errors";

import type { Quote } from "@/features/quote/types";

const L = QUOTE_PRICE_REVIEW_LABELS;

export type PriceReviewDialog = "approvePrice" | "rejectPrice" | "withdrawPriceReview" | null;

/**
 * The three price review dialogs (14 BR-10, B2.3), each sending the `version` on screen: approve (`ApprovePriceDialog`:
 * note required below cost, `noteToSales`) → sent to the customer; reject (reason required, ≤ 500, BE
 * `PriceRejection`) → the draft is Sales' again; withdraw (Sales) → the draft is Sales' again. The four-eyes rule (the
 * submitter decides nothing, BE 403 QUOTE_PRICE_REVIEW_SELF) is gated by the lifecycle and answered by the BE's message.
 */
export function PriceReviewDialogs({
  quote,
  open,
  onClose,
  onError,
}: {
  quote: Quote;
  open: PriceReviewDialog;
  onClose: () => void;
  onError: (error: unknown) => void;
}) {
  const reject = useRejectQuotePrice();
  const withdraw = useWithdrawQuotePriceReview();
  const target = { id: quote.id, version: quote.version };
  const callbacks = {
    onSuccess: onClose,
    onError: (error: unknown) => {
      if (closesReviewDialog(error)) onClose();
      onError(error);
    },
  };

  return (
    <>
      <ApprovePriceDialog
        quote={quote}
        open={open === "approvePrice"}
        onClose={onClose}
        onError={onError}
      />
      <ConfirmDialog
        open={open === "rejectPrice"}
        onOpenChange={(next) => !next && onClose()}
        title={L.rejectDialog.title(quote.quoteNumber)}
        description={L.rejectDialog.description}
        confirmLabel={L.rejectDialog.confirm}
        requireReason
        reasonLabel={L.rejectDialog.reasonLabel}
        reasonMaxLength={QUOTE_PRICE_REVIEW_LIMITS.noteMax}
        loading={reject.isPending}
        closeOnConfirm={false}
        onConfirm={(reason) => reject.mutate({ ...target, reason: reason ?? "" }, callbacks)}
      >
        <PriceDecisionFacts quote={quote} />
      </ConfirmDialog>
      <ConfirmDialog
        open={open === "withdrawPriceReview"}
        onOpenChange={(next) => !next && onClose()}
        title={L.withdrawDialog.title}
        description={L.withdrawDialog.description}
        confirmLabel={L.withdrawDialog.confirm}
        variant="default"
        loading={withdraw.isPending}
        closeOnConfirm={false}
        onConfirm={() => withdraw.mutate(target, callbacks)}
      />
    </>
  );
}
