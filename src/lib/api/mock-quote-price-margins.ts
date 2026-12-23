/**
 * The Sales Manager's margins of a quote's price review in the mock (BE `QuoteService.priceReviewMargins`, B2.3, D1;
 * `QuotePriceReviewMarginsResponse`). Each break is measured on the cost store (`mock-cost-store`) at its own first
 * carton: price, cost, floor, suggested, markup pair, layer (the mock has the company default only), margin per unit and
 * on price, zone (BELOW_COST under the cost). While the review waits the figures are of now — what approving freezes —
 * unless a break has no cost now (`ready` false, the submission's figures); approved: the approval's; else the
 * submission's. The plate fees are of now: what the plates of each SKU cost (`mock-plate-work`).
 */

import { MOCK_MARGIN_POLICY, mockBandAt } from "./mock-cost-store";
import { mockPlateWork } from "./mock-plate-work";

import type { PriceZone } from "@/constants/quote-costing";
import type { MockPriceReview } from "./mock-quote-price-review";
import type { MockQuote } from "./mock-quote-store";

export interface MockMarginFigure {
  lineNo: number;
  sku: string;
  minCartons: number;
  price: number;
  unitCost: number;
  floorPrice: number;
  suggestedPrice: number;
  zone: PriceZone;
}

/** BE `PriceZone.of`: under cost, under floor, under suggested, else at or above it. */
function zoneOf(price: number, cost: number, floor: number, suggested: number): PriceZone {
  if (price < cost) return "BELOW_COST";
  if (price < floor) return "BELOW_FLOOR";
  return price < suggested ? "DISCRETION" : "AT_OR_ABOVE_SUGGESTED";
}

/** Every priced break measured now; null when one has no band (the BE's `ready` false). */
export function measureNow(quote: MockQuote): MockMarginFigure[] | null {
  const figures: MockMarginFigure[] = [];
  for (const line of quote.lines)
    for (const tier of line.tiers) {
      const { band } = mockBandAt(line.sku, tier.minQuantity);
      if (!band || tier.unitPrice == null) return null;
      figures.push({
        lineNo: line.lineNo,
        sku: line.sku,
        minCartons: tier.minQuantity,
        price: tier.unitPrice,
        unitCost: band.unitCost,
        floorPrice: band.floor,
        suggestedPrice: band.suggested,
        zone: zoneOf(tier.unitPrice, band.unitCost, band.floor, band.suggested),
      });
    }
  return figures;
}

/** BigDecimal `setScale(2, HALF_UP)`: half away from zero, negatives included. */
const halfUp2 = (value: number) => (Math.sign(value) * Math.round(Math.abs(value) * 100)) / 100;

export const anyBelowCost = (figures: readonly MockMarginFigure[]) =>
  figures.some((figure) => figure.zone === "BELOW_COST");

/** BE `…Margins.PlateFee`: each plate fee against what its plates cost. */
const marginPlateFees = (quote: MockQuote) =>
  quote.fees
    .filter((fee) => fee.kind === "PLATE_FEE")
    .map((fee) => {
      const makings = mockPlateWork(fee.sku ?? "")?.makings ?? [];
      const plateCost =
        makings.length === 0
          ? null
          : makings.reduce((sum, making) => sum + (making.amount ?? 0), 0);
      return {
        lineNo: quote.lines.find((line) => line.sku === fee.sku)?.lineNo ?? 1,
        sku: fee.sku,
        price: fee.amount,
        plateCost,
        zone:
          plateCost === null || fee.amount === null
            ? null
            : fee.amount < plateCost
              ? "BELOW_FLOOR"
              : "AT_OR_ABOVE_SUGGESTED",
        makings: makings.map(({ amount, ...making }) => ({ ...making, cost: amount })),
      };
    });

/** BE `QuotePriceReviewMarginsResponse` for the quote's latest review. */
export function marginsOf(quote: MockQuote, review: MockPriceReview) {
  const submitted = review.submittedFigures ?? [];
  let shown = submitted;
  let figuresAt = "SUBMISSION";
  let ready = true;
  if (review.outcome === "PENDING") {
    const now = measureNow(quote);
    if (now) {
      shown = now;
      figuresAt = "NOW";
    } else ready = false;
  } else if (review.outcome === "APPROVED" && review.approvedFigures) {
    shown = review.approvedFigures;
    figuresAt = "APPROVAL";
  }
  const { minMarkupPercent, targetMarkupPercent } = MOCK_MARGIN_POLICY;
  return {
    quoteId: quote.id,
    reviewId: review.id,
    revision: review.revision,
    outcome: review.outcome,
    figuresAt,
    ready,
    belowCost: anyBelowCost(shown),
    dueAt: review.dueAt,
    lines: shown.map((figure) => {
      const was = submitted.find(
        (s) => s.lineNo === figure.lineNo && s.minCartons === figure.minCartons,
      );
      const margin = figure.price - figure.unitCost;
      return {
        ...figure,
        minMarkupPercent,
        targetMarkupPercent,
        layer: "DEFAULT",
        marginOnPrice: figure.price === 0 ? null : halfUp2((margin * 100) / figure.price),
        marginAmount: margin,
        submittedUnitCost: was?.unitCost ?? null,
        submittedFloorPrice: was?.floorPrice ?? null,
        submittedZone: was?.zone ?? null,
      };
    }),
    plateFees: marginPlateFees(quote),
  };
}
