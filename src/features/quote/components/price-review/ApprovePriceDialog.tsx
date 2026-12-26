"use client";

import { useState } from "react";

import { QUOTE_PRICE_REVIEW_LABELS, QUOTE_PRICE_REVIEW_LIMITS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { serverMessageOf } from "@/lib/api/error-message";
import { useApproveQuotePrice } from "@/features/quote/price-review-mutations";
import { usePriceReviewMargins } from "@/features/quote/price-review-queries";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { StatusTag } from "@/components/shared/StatusTag";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { QuoteMergeError } from "../amendment/QuoteMergeError";
import { flaggedPrices } from "./flagged-prices";
import { FlaggedPrices } from "./FlaggedPrices";
import { PriceDecisionFacts } from "./PriceDecisionFacts";
import { closesReviewDialog } from "./price-review-errors";

import type { Quote } from "@/features/quote/types";

const A = QUOTE_PRICE_REVIEW_LABELS.approveDialog;
const MAX = QUOTE_PRICE_REVIEW_LIMITS.noteMax;
const BELOW_COST = "QUOTE_BELOW_COST_REASON_REQUIRED";

/**
 * Approving a quote's prices (B2.3; BE `QuoteService.approvePrice`): the quote is sent to the customer at once, so the
 * dialog says which quote, whose, how much, and every price it lets through below the floor.
 * - BR-Q15: a price below cost (`margins.belowCost`, the figures approving freezes, D1) needs the note as its reason —
 *   the confirm stays off until one is written; the BE measures again on approval, so its 400
 *   QUOTE_BELOW_COST_REASON_REQUIRED is shown under the note too and makes it required from then on.
 * - `noteToSales`: Sales read the note only when ticked (and only with a note: the BE stores it with one alone).
 * - A waiting review with a break that has no cost now (`ready` false) is refused by the BE (409 QUOTE_PRICING_NOT_READY):
 *   the confirm is off and says why.
 * - Decided meanwhile by someone else / stale version → the quote reloads and the dialog closes; other refusals are
 *   shown by the page (toast) and the dialog stays.
 */
export function ApprovePriceDialog({
  quote,
  open,
  onClose,
  onError,
}: {
  quote: Quote;
  open: boolean;
  onClose: () => void;
  onError: (error: unknown) => void;
}) {
  const [note, setNote] = useState("");
  const [noteToSales, setNoteToSales] = useState(false);
  const [belowCostError, setBelowCostError] = useState<string | null>(null);
  const [mergeError, setMergeError] = useState<unknown>(null);
  const approve = useApproveQuotePrice();
  const margins = usePriceReviewMargins(quote.id, open);
  const belowCost = margins.data?.belowCost === true || belowCostError !== null;
  const notReady = margins.data?.ready === false;
  const flagged = flaggedPrices(margins.data);
  // Said once: by the price it is true of, else for the quote (the BE measures again on approval)
  const costTag = belowCost && !flagged.some((price) => price.zone === "BELOW_COST");
  const blank = note.trim() === "";
  const close = () => {
    setNote("");
    setNoteToSales(false);
    setBelowCostError(null);
    setMergeError(null);
    onClose();
  };
  const fail = (error: unknown) => {
    if (error instanceof ApiError && error.code === BELOW_COST)
      setBelowCostError(serverMessageOf(error) ?? A.belowCostRequired);
    else if (error instanceof ApiError && error.code === "QUOTE_MERGE_ASK_PENDING")
      setMergeError(error);
    else {
      if (closesReviewDialog(error)) close();
      onError(error);
    }
  };
  const confirm = () =>
    approve.mutate(
      { id: quote.id, version: quote.version, note, noteToSales },
      { onSuccess: close, onError: fail },
    );

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !next && close()}
      title={A.title(quote.quoteNumber)}
      description={A.description}
      confirmLabel={A.confirm}
      variant="default"
      loading={approve.isPending}
      closeOnConfirm={false}
      error={mergeError ? <QuoteMergeError error={mergeError} quoteId={quote.id} /> : undefined}
      confirmDisabled={note.length > MAX || (belowCost && blank) || notReady || margins.isLoading}
      onConfirm={confirm}
    >
      <div className="space-y-3">
        <PriceDecisionFacts quote={quote} />
        {margins.isLoading && <p className="text-ink-tertiary text-xs">{A.loadingMargins}</p>}
        <FlaggedPrices prices={flagged} />
        {(costTag || notReady) && (
          <p className="flex flex-wrap gap-1.5">
            {costTag && (
              <StatusTag tone="danger">{QUOTE_PRICE_REVIEW_LABELS.margins.belowCost}</StatusTag>
            )}
            {notReady && <StatusTag tone="warning">{A.notReady}</StatusTag>}
          </p>
        )}
        <div className="space-y-1">
          <Label htmlFor="price-approval-note" className={FIELD_LABEL_CLASS}>
            <span>
              {belowCost ? A.belowCostNoteLabel : A.noteLabel}
              {belowCost && (
                <span aria-hidden="true" className="text-danger">
                  {" "}
                  *
                </span>
              )}
            </span>
          </Label>
          <Textarea
            id="price-approval-note"
            // The scrolling list above can take the focus too: the dialog opens on what the manager writes.
            autoFocus
            rows={3}
            value={note}
            required={belowCost}
            aria-invalid={belowCostError !== null || note.length > MAX}
            aria-describedby={belowCostError ? "price-approval-note-error" : undefined}
            onChange={(event) => setNote(event.target.value)}
            className={FORM_TEXTAREA_CLASS}
          />
          {note.length > MAX && (
            <p className="text-danger text-xs">{QUOTE_PRICE_REVIEW_LABELS.noteTooLong}</p>
          )}
          {belowCostError && (
            <p id="price-approval-note-error" role="alert" className="text-danger text-xs">
              {belowCostError}
            </p>
          )}
        </div>
        <label className="text-ink-secondary flex items-center gap-2 text-[0.8125rem]">
          <Checkbox
            checked={noteToSales && !blank}
            disabled={blank}
            onCheckedChange={(value) => setNoteToSales(value === true)}
          />
          {A.noteToSales}
        </label>
      </div>
    </ConfirmDialog>
  );
}
