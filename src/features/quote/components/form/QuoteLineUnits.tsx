interface QuoteLineUnitsProps {
  units: number | null;
  unitsPerCarton: number | null;
}

export function QuoteLineUnits({ units, unitsPerCarton }: QuoteLineUnitsProps) {
  return (
    <>
      {units !== null ? formatNumber(units) : <span className="text-ink-tertiary">—</span>}
      {unitsPerCarton && (
        <span className="text-ink-secondary block text-xs font-normal">
          {formatNumber(unitsPerCarton)}/{L.carton}
        </span>
      )}
    </>
  );
}

import { PRICE_CHECK_LABELS as L } from "@/constants/labels-pricing-settings";

import { formatNumber } from "@/lib/format/number";
