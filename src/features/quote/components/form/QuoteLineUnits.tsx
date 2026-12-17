import { PRICE_CHECK_LABELS as L } from "@/constants/labels-quote-price-check";

import { formatNumber } from "@/lib/format/number";

import { LINE_BOX, LINE_SUB } from "./line-cell-classes";

interface QuoteLineUnitsProps {
  units: number | null;
  unitsPerCarton: number | null;
}

/** Ô "Cái" của dòng: tổng số cái, dưới là số cái / thùng (cùng kiểu dòng phụ với các cột số khác). */
export function QuoteLineUnits({ units, unitsPerCarton }: QuoteLineUnitsProps) {
  return (
    <>
      <span className={`${LINE_BOX} justify-end`}>
        {units !== null ? formatNumber(units) : <span className="text-ink-tertiary">—</span>}
      </span>
      {unitsPerCarton && (
        <span className={`${LINE_SUB} block font-sans font-normal`}>
          {formatNumber(unitsPerCarton)}/{L.carton}
        </span>
      )}
    </>
  );
}
