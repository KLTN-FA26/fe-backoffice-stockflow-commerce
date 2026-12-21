"use client";

import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { COST_SHEET_DETAIL_LABELS } from "@/constants/labels-cost-sheet";
import { formatMoney } from "@/lib/format/money";
import { DetailPanel, Fact } from "@/components/shared/DetailPanel";
import { StatusTag } from "@/components/shared/StatusTag";

import { percentText } from "../../selectors";
import { NOTE } from "../shared";

import type { CostBreakView, MarginOverride } from "../../types";

const L = COST_SHEET_DETAIL_LABELS;
const vnd = (n: number) => formatMoney(n, "VND");

/** A price beside the two readings of it: markup on cost typed, margin on the price (`PriceBand`). */
export function PriceWithMarkup({
  price,
  plus,
  margin,
}: {
  price: number;
  plus: number;
  margin: number;
}) {
  return (
    <>
      <span className="tabular-nums">{vnd(price)}</span>
      <span className={`${NOTE} block font-normal tabular-nums`}>
        {L.markup(percentText(plus), percentText(margin))}
      </span>
    </>
  );
}

/**
 * The one cost of a sheet entered per pricing request (freight included) and its band: floor, suggested price, the
 * layer whose pair it follows. Four facts of the sheet's "Giá vốn" grid.
 */
export function SingleCostFacts({ cost }: { cost: CostBreakView }) {
  const { band } = cost;
  return (
    <>
      <Fact label={L.facts.unitCost}>
        <span className="tabular-nums">{vnd(cost.unitCost)}</span>
      </Fact>
      <Fact label={L.facts.floor}>
        <PriceWithMarkup
          price={band.floorUnitPrice}
          plus={band.minMarkupPercent}
          margin={band.floorMarginOnPrice}
        />
      </Fact>
      <Fact label={L.facts.suggested}>
        <PriceWithMarkup
          price={band.suggestedUnitPrice}
          plus={band.targetMarkupPercent}
          margin={band.suggestedMarginOnPrice}
        />
      </Fact>
      <Fact label={L.facts.layer}>
        <StatusTag tone={band.layer === "SKU" ? "warning" : "neutral"}>
          {MARGIN_LAYER_LABELS[band.layer]}
        </StatusTag>
      </Fact>
    </>
  );
}

/** The SKU's own band ("Khung riêng"): one pair, its reason and who set it. */
export function OwnBandPanel({ band }: { band: MarginOverride }) {
  return (
    <DetailPanel title={L.overrideTitle} description={L.overrideBy(band.setByName ?? L.system)}>
      <p className="text-[0.8125rem] tabular-nums">
        {percentText(band.minMarkupPercent)}% – {percentText(band.targetMarkupPercent)}%
      </p>
      {band.reason && (
        <p className="text-ink-secondary mt-2 text-[0.8125rem] whitespace-pre-line">
          {band.reason}
        </p>
      )}
    </DetailPanel>
  );
}
