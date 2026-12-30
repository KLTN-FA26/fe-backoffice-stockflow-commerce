import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";

import { skuKey } from "@/features/quote/fee-places";
import { notReadyPlateFees, plateFeeReasonLabel } from "@/features/quote/selectors";

import type { Quote } from "@/features/quote/types";
import type { LineVerdictRow } from "./useLineVerdicts";

const S = QUOTE_FORM_LABELS.summary;

/**
 * What keeps the prices from being sent as they stand, beside the totals: lines below the floor (they go to the Sales
 * Manager), lines without a cost and plate fees the BE cannot decide (they cannot be sent at all, 409
 * QUOTE_PRICING_NOT_READY). Every line says its own verdict in the table, so nothing shows when all is well.
 */
export function QuotePriceWarnings({
  quote,
  rows,
}: {
  quote: Quote;
  rows: readonly LineVerdictRow[];
}) {
  const approval = rows.filter((row) => row.verdict === "needsApproval").length;
  const noCost = rows.filter((row) => row.verdict === "noPrice").length;
  // The live check of the form measures breaks only: the plate fees are the last save's, for the SKUs still on the form. A
  // retired set nobody decided to make again is said as such, never as a line without a cost.
  const skus = new Set(rows.map((row) => skuKey(row.sku)));
  const plates = notReadyPlateFees(quote.priceCheck).filter((fee) => skus.has(skuKey(fee.sku)));
  const text = [
    approval > 0 ? S.needsApproval(approval) : null,
    noCost > 0 ? PL.summary.notReady(noCost) : null,
    plates.length > 0 ? PL.summary.plateNotReady(plates.length) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    // Always in the page: a live region must be there before its words are.
    <div aria-live="polite" className="text-warning-ink text-sm empty:hidden">
      {text && <p className="font-medium">{text}</p>}
      {plates.length > 0 && (
        <ul className="mt-1 text-[0.8125rem]">
          {plates.map((fee) => (
            <li key={fee.sku}>
              {PL.send.blockPlateNotReady(fee.sku, plateFeeReasonLabel(fee.reason))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
