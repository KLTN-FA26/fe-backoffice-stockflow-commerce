import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";

import { MONO } from "../copy";

import type { QuoteShippingBudget } from "@/features/quote/types";

const vnd = (value: number) => formatMoney(value, "VND");

/**
 * The fee as the server will compute it on save (VC-1: `F = Σ S_i × c_i`) and the fee by distance band × m³ of the current
 * estimate, what the suggestions come from (flow audit round 2 B3). Lines without a surcharge are counted (a send needs
 * them all); a fee of 0 means no shipping fee line at all (14 BR-20).
 */
export function SurchargeTotals({
  fee,
  budget,
  anyLine,
}: {
  fee: { fee: number; missing: number };
  budget: QuoteShippingBudget | null;
  anyLine: boolean;
}) {
  return (
    <>
      <dl
        aria-live="polite"
        className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-(--table-line) pt-2 text-[0.8125rem]"
      >
        <dt className="text-ink-primary font-semibold">{B.surcharge.fee}</dt>
        <dd className={`text-ink-primary text-right font-semibold ${MONO}`}>{vnd(fee.fee)}</dd>
        {budget?.distanceShippingFee?.fee != null && (
          <>
            <dt className="text-ink-secondary">{B.surcharge.suggestedFee}</dt>
            <dd className={`text-ink-primary text-right ${MONO}`}>
              {vnd(budget.distanceShippingFee.fee)}
            </dd>
          </>
        )}
      </dl>
      {fee.missing > 0 && (
        <p className="text-warning-ink text-xs">{B.surcharge.missing(fee.missing)}</p>
      )}
      {fee.missing === 0 && fee.fee === 0 && anyLine && (
        <p className="text-ink-tertiary text-xs">{B.surcharge.noFee}</p>
      )}
    </>
  );
}
