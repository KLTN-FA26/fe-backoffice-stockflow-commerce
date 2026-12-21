"use client";

import {
  PLATE_SET_STATUS_LABELS,
  PRINT_DIFFERENCE_LABELS as D,
} from "@/constants/labels-quote-costing";
import { COMPARISON_LABELS as L } from "@/constants/labels-cost-sheet";
import { PRINT_LAYOUT_LABELS } from "@/constants/labels-design-sales";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { StatusTag } from "@/components/shared/StatusTag";

import { breaksAscending, singleBreakOf } from "../../selectors";
import { DASH, MONO, NOTE } from "../shared";

import type { CostComparison } from "../../types";

type Side = NonNullable<CostComparison["parent"]>;

const printRows = (side: Side) => {
  const p = side.print;
  return [
    [D.METHOD, p?.methodName ?? p?.methodCode ?? DASH],
    [D.LAYOUT, p?.layout ? (PRINT_LAYOUT_LABELS[p.layout] ?? p.layout) : DASH],
    [D.COLOUR_COUNT, p?.colourCount == null ? DASH : formatNumber(p.colourCount)],
    [D.PLATE_COUNT, p?.plateCount == null ? DASH : formatNumber(p.plateCount)],
    [
      D.INKS,
      p?.inks
        ?.map((i) => i.name ?? i.ref ?? i.hex)
        .filter(Boolean)
        .join(", ") || DASH,
    ],
  ] as const;
};

/** One cost per piece; an old per-SKU sheet's breaks "N: cost" each. */
function lastCostText(breaks: readonly { minCartons: number; unitCost: number }[]) {
  const single = singleBreakOf(breaks);
  if (single) return L.perUnit(formatMoney(single.unitCost, "VND"));
  return breaksAscending(breaks)
    .map((b) => `${formatNumber(b.minCartons)}: ${formatMoney(b.unitCost, "VND")}`)
    .join(" · ");
}

/**
 * "So với mã cũ": the SKU beside the one it revises — print facts, what differs, the old SKU's last cost sheet and
 * plate sets. Not shown when the SKU revises nothing (`parent` null).
 */
export function ComparisonBlock({ comparison }: { comparison: CostComparison }) {
  const { current, parent } = comparison;
  if (!parent) return null;
  const last = comparison.parentLastCostSheet;
  const sides: readonly (readonly [string, Side])[] = [
    [L.current, current],
    [L.parent, parent],
  ];
  return (
    <DetailPanel title={L.title} description={L.revisionOf(parent.sku)}>
      <p className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        {comparison.differences.length === 0 ? (
          <StatusTag tone="positive">{L.noDifference}</StatusTag>
        ) : (
          <>
            <span className="text-ink-secondary">{L.differences}:</span>
            {comparison.differences.map((d) => (
              <StatusTag key={d} tone="warning">
                {D[d]}
              </StatusTag>
            ))}
          </>
        )}
      </p>
      <div className="grid grid-cols-2 gap-4">
        {sides.map(([title, side]) => (
          <div key={title} className="space-y-2">
            <p className="text-ink-secondary text-xs font-medium">
              {title} · <span className={MONO}>{side.sku}</span>
            </p>
            <FactGrid columns={2}>
              {printRows(side).map(([label, value]) => (
                <Fact key={label} label={label}>
                  {value}
                </Fact>
              ))}
            </FactGrid>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-1">
        <p className="text-ink-secondary text-xs font-medium">{L.lastSheet}</p>
        {last ? (
          <p className="text-xs tabular-nums">
            {lastCostText(last.breaks)}
            <span className={`${NOTE} ml-2`}>
              {formatDate(last.validFrom)} – {formatDate(last.validUntil)}
            </span>
          </p>
        ) : (
          <p className={NOTE}>{L.noLastSheet}</p>
        )}
      </div>
      {comparison.parentPlateSets.length > 0 && (
        <div className="mt-4 space-y-1">
          <p className="text-ink-secondary text-xs font-medium">{L.plateSets}</p>
          <ul className="space-y-0.5 text-xs">
            {comparison.parentPlateSets.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-1.5">
                <span>{PLATE_SET_STATUS_LABELS[p.status]}</span>
                {p.expired && <StatusTag tone="danger">{L.expired}</StatusTag>}
                <span className="text-ink-secondary tabular-nums">
                  {L.plateCol.plates}: {formatNumber(p.plateCount)}
                  {p.holderName ? ` · ${p.holderName}` : ""}
                  {p.keepUntil ? ` · ${L.plateCol.keepUntil} ${formatDate(p.keepUntil)}` : ""}
                  {p.cost != null ? ` · ${formatMoney(p.cost, "VND")}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </DetailPanel>
  );
}
