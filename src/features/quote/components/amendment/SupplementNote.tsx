import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { formatMoney } from "@/lib/format/money";

import { supplementSummary } from "@/features/quote/supplement-selectors";

import type { Quote } from "@/features/quote/types";

const money = (value: number | null) => formatMoney(value ?? 0, "VND");

/**
 * Beside the totals of a supplementary quote: what the customer's acceptance does to the order, while it can still come.
 * An order agreed before 18/12/2026 may carry a shipping fee: said when the supplement changes it.
 */
export function SupplementNote({ quote }: { quote: Quote }) {
  const summary = supplementSummary(quote);
  if (!summary) return null;
  const { pending, shippingFeeBefore, shippingFeeAfter } = summary;
  const shippingChanged = (shippingFeeBefore ?? 0) !== (shippingFeeAfter ?? 0);
  if (!pending && !shippingChanged) return null;
  return (
    <div className="text-ink-secondary max-w-[68ch] space-y-1 text-[0.8125rem] leading-5">
      {pending && <p>{L.onAcceptance}</p>}
      {shippingChanged && (
        <p className="tabular-nums">
          {L.shippingFee(money(shippingFeeBefore), money(shippingFeeAfter))}
        </p>
      )}
    </div>
  );
}
