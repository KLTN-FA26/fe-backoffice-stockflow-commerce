import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { formatRatePercent } from "@/lib/format/number";

import { money } from "./margin-cells";

import type { PriceReviewMarginLine, PriceReviewMargins } from "@/features/quote/types";

const A = QUOTE_PRICE_REVIEW_LABELS.approveDialog;

export interface FlaggedPrice {
  key: string;
  sku: string;
  /** Which break of the line, or that it is the plates' fee. */
  of: string;
  price: string;
  /** What the price is measured against, in words with its figure. */
  against: string;
  zone: PriceReviewMarginLine["zone"];
}

const isLow = (row: { zone: PriceReviewMarginLine["zone"] }) =>
  row.zone === "BELOW_FLOOR" || row.zone === "BELOW_COST";

/**
 * The prices an approval lets through: breaks below their floor or cost, plate fees below what the plates cost — in the
 * zones the BE measured, nothing worked out here.
 */
export function flaggedPrices(margins: PriceReviewMargins | undefined): FlaggedPrice[] {
  if (!margins) return [];
  const breaks = margins.lines
    .filter(isLow)
    .sort((a, b) => a.lineNo - b.lineNo || a.minCartons - b.minCartons)
    .map((line) => ({
      key: `line-${line.lineNo}-${line.minCartons}`,
      sku: line.sku,
      of: A.fromCartons(line.minCartons),
      price: A.perPiece(money(line.price)),
      against:
        line.marginOnPrice == null
          ? A.floor(money(line.floorPrice))
          : `${A.floor(money(line.floorPrice))} · ${A.margin(formatRatePercent(line.marginOnPrice))}`,
      zone: line.zone,
    }));
  const fees = margins.plateFees.filter(isLow).map((fee) => ({
    key: `fee-${fee.lineNo}-${fee.sku}`,
    sku: fee.sku,
    of: QUOTE_PRICE_REVIEW_LABELS.margins.plateFee,
    price: money(fee.price),
    against: A.plateCost(money(fee.plateCost)),
    zone: fee.zone,
  }));
  return [...breaks, ...fees];
}
