"use client";

import { PRICING_FEASIBILITY_LABELS as F } from "@/constants/labels-pricing-request-form";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL, textCell } from "@/components/shared/column-helpers";

import type { CostingFacts } from "@/features/cost-sheet";
import type { ColumnDef } from "@/components/shared/DataTable";

type Line = CostingFacts["lines"][number];

// Fixed widths (`fixedLayout`): the producers take what SKU and method leave, one producer per line, so a long name
// wraps inside the column instead of being clipped by it.
const COLUMNS: ColumnDef<Line>[] = [
  {
    key: "sku",
    header: F.col.sku,
    headerClassName: "w-56",
    cell: (line) => (
      <span title={line.sku} className={`${CELL.sku} block truncate`}>
        {line.sku}
      </span>
    ),
  },
  {
    ...textCell<Line>("method", F.col.method, (line) => line.printMethodName),
    headerClassName: "w-48",
    className: "whitespace-normal",
  },
  {
    key: "producers",
    header: F.col.producers,
    className: "whitespace-normal",
    cell: (line) => {
      if (line.producers.length === 0)
        return <span className="text-danger text-sm">{F.noProducer}</span>;
      return (
        <ul className={CELL.text}>
          {line.producers.map((producer) => (
            <li key={producer.id} className="break-words">
              {producer.name}
            </li>
          ))}
        </ul>
      );
    },
  },
];

/**
 * Who can print each line (HOP-DONG-API §4.1 `lines[].producers`): fixed facts, the same for every customer, none marked
 * — what the coordinator reads before confirming. A line nobody prints is refused at confirmation (409
 * PRICING_REQUEST_NO_PRODUCER).
 */
export function FeasibilityProducers({ lines }: { lines: readonly Line[] }) {
  const sorted = [...lines].sort((a, b) => a.lineNo - b.lineNo);
  return (
    <DetailSection title={`${F.producersTitle} (${sorted.length})`} bare>
      <DataTable data={sorted} columns={COLUMNS} rowKey={(line) => line.lineId} dense fixedLayout />
    </DetailSection>
  );
}
