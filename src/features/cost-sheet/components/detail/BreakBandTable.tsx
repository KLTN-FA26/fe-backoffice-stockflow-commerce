"use client";

import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { COST_SHEET_DETAIL_LABELS } from "@/constants/labels-cost-sheet";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { DataTable } from "@/components/shared/DataTable";
import { StatusTag } from "@/components/shared/StatusTag";
import { CELL } from "@/components/shared/column-helpers";

import { breaksAscending } from "../../selectors";
import { PriceWithMarkup } from "./CostFacts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostBreakView } from "../../types";

const L = COST_SHEET_DETAIL_LABELS;
const C = L.col;
const vnd = (n: number) => formatMoney(n, "VND");

function PriceCell(props: { price: number; plus: number; margin: number }) {
  return (
    <span className="block text-right">
      <PriceWithMarkup {...props} />
    </span>
  );
}

const COLUMNS: ColumnDef<CostBreakView>[] = [
  {
    key: "minCartons",
    header: C.minCartons,
    align: "right",
    cell: (b) => <span className={CELL.number}>{formatNumber(b.minCartons)}</span>,
  },
  {
    key: "unitCost",
    header: C.unitCost,
    align: "right",
    cell: (b) => <span className={CELL.number}>{vnd(b.unitCost)}</span>,
  },
  {
    key: "floor",
    header: C.floor,
    align: "right",
    cell: (b) => (
      <PriceCell
        price={b.band.floorUnitPrice}
        plus={b.band.minMarkupPercent}
        margin={b.band.floorMarginOnPrice}
      />
    ),
  },
  {
    key: "suggested",
    header: C.suggested,
    align: "right",
    cell: (b) => (
      <PriceCell
        price={b.band.suggestedUnitPrice}
        plus={b.band.targetMarkupPercent}
        margin={b.band.suggestedMarginOnPrice}
      />
    ),
  },
  {
    key: "layer",
    header: C.layer,
    cell: (b) => (
      <StatusTag tone={b.band.layer === "SKU" ? "warning" : "neutral"}>
        {MARGIN_LAYER_LABELS[b.band.layer]}
      </StatusTag>
    ),
  },
];

/**
 * An old per-SKU sheet with several breaks ("từ N thùng"), read only: per break its cost, floor, suggested price and
 * layer. A sheet entered per pricing request has one cost and shows `SingleCostFacts` instead (18/12/2026).
 */
export function BreakBandTable({ breaks }: { breaks: readonly CostBreakView[] }) {
  return (
    <DataTable
      data={breaksAscending(breaks)}
      columns={COLUMNS}
      rowKey={(b) => String(b.minCartons)}
      label={L.breaksTitle}
    />
  );
}
