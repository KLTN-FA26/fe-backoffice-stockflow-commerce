import { QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { totalsText } from "@/features/quote/shipping-estimate-rules";

import type { QuoteShippingTotals } from "@/features/quote/types";

/**
 * The instant line "N thùng · X m³ · Y kg" and the SKUs left out because their carton has no size or weight (SE1
 * `missing`): the numbers cover only the estimable lines, so the missing ones are named, never silently dropped.
 */
export function ShippingTotalsSummary({
  totals,
}: {
  totals: Pick<QuoteShippingTotals, "cartons" | "volumeM3" | "weightKg" | "missing">;
}) {
  return (
    <div className="space-y-1">
      <p className="text-ink-primary text-[0.8125rem] font-medium tabular-nums">
        {totalsText(totals)}
      </p>
      {totals.missing.length > 0 && (
        <div className="text-ink-secondary text-xs">
          <p className="text-warning-ink font-medium">
            {`${totals.missing.length} SKU ${L.missingTitle}:`}
          </p>
          <ul aria-label={L.missingTitle} className="list-disc space-y-0.5 pl-5">
            {totals.missing.map((entry) => (
              <li key={entry.sku}>
                <span className="font-[family-name:var(--font-mono)]">{entry.sku}</span> —{" "}
                {L.missingReason[entry.reason]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
