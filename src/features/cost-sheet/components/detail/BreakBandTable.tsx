"use client";

import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { COST_SHEET_DETAIL_LABELS } from "@/constants/labels-cost-sheet";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { DataTable } from "@/components/shared/DataTable";
import { StatusTag } from "@/components/shared/StatusTag";

import { breaksAscending, percentText } from "../../selectors";
import { NOTE } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostBreakView } from "../../types";

const L = COST_SHEET_DETAIL_LABELS;
const C = L.col;
const vnd = (n: number) => formatMoney(n, "VND");

/** A price beside the two readings of it: markup on cost typed, margin on the price (`PriceBand`). */
function PriceCell({ price, plus, margin }: { price: number; plus: number; margin: number }) {
  return (
    <span className="block text-right">
      <span className="tabular-nums">{vnd(price)}</span>
      <span className={`${NOTE} block tabular-nums`}>
        {L.markup(percentText(plus), percentText(margin))}
      </span>
    </span>
  );
}

const COLUMNS: ColumnDef<CostBreakView>[] = [
  {
    key: "minCartons",
    header: C.minCartons,
    align: "right",
    cell: (b) => <span className="tabular-nums">{formatNumber(b.minCartons)}</span>,
  },
  {
    key: "unitCost",
    header: C.unitCost,
    align: "right",
    cell: (b) => <span className="tabular-nums">{vnd(b.unitCost)}</span>,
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

/** Per break: cost, floor, suggested price, "Cộng x% · Biên y%", and the layer whose pair it follows. */
export function BreakBandTable({ breaks }: { breaks: readonly CostBreakView[] }) {
  return (
    <DataTable
      data={breaksAscending(breaks)}
      columns={COLUMNS}
      rowKey={(b) => String(b.minCartons)}
      caption={L.breaksTitle}
    />
  );
}
