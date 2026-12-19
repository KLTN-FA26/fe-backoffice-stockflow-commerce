import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { pricingRequest } from "../../pricing-request/__tests__/fixtures";
import { SKU } from "../__fixtures__/quote-ds02";
import { PRICING_REQUEST_ID } from "../__fixtures__/quote-deal";

import type { RouteHandler } from "@/test/api-screen";

interface Band {
  /** Per carton (BE `PriceCheckResponses.Tier`). */
  floor: number;
  suggested: number;
}

/**
 * A `POST /quotes/price-check` route for screen tests (ADR-0021): every asked line gets the band given (per carton) and
 * the verdict the BE would give its price - none typed NOT_PRICED, from the suggestion AT_OR_ABOVE_SUGGESTED, from the
 * floor DISCRETION, below it BELOW_FLOOR. With no band, every line reads NO_COST and the answer is not ready. The body
 * names lines only (HOP-DONG-API 2026-12-18 §6.8): SKU and cartons are the request's, here the demo line's unless given.
 */
export function priceCheckRoute(
  band: Band | null,
  lineOf: (lineId: string, index: number) => { sku: string; cartons: number } = () => ({
    sku: SKU,
    cartons: 60,
  }),
): Record<string, RouteHandler> {
  return {
    [QUOTE_PRICE_CHECK.path]: (_params, body) => {
      const request = body as { lines: { lineId: string; cartonPrice: number | null }[] };
      const tiers = request.lines.map((line, index) => ({
        lineNo: index + 1,
        ...lineOf(line.lineId, index),
        floorCartonPrice: band?.floor ?? null,
        suggestedCartonPrice: band?.suggested ?? null,
        costValidUntil: band ? "2099-12-31" : null,
        verdict: !band
          ? "NO_COST"
          : line.cartonPrice === null
            ? "NOT_PRICED"
            : line.cartonPrice >= band.suggested
              ? "AT_OR_ABOVE_SUGGESTED"
              : line.cartonPrice >= band.floor
                ? "DISCRETION"
                : "BELOW_FLOOR",
      }));
      return {
        customerId: "c1",
        needsApproval: tiers.some((tier) => tier.verdict === "BELOW_FLOOR"),
        ready: band !== null,
        tiers,
      };
    },
  };
}

/**
 * `GET /pricing-requests/{id}` of the request `DEAL_DRAFT` was drawn from, one line per SKU (`PRL-<sku>`). The quote
 * response carries no `pricingRequestLineId` (BE `QuoteResponse.Line`), so the form matches its lines to the request's by
 * SKU before it price-checks them (`useDraftPriceCheck`); without this route the check is never asked.
 */
export function dealRequestRoute(skus: readonly string[] = [SKU]): Record<string, RouteHandler> {
  return {
    [`/pricing-requests/${PRICING_REQUEST_ID}`]: () =>
      pricingRequest({
        id: PRICING_REQUEST_ID,
        lines: skus.map((sku, index) => ({
          ...pricingRequest().lines[0]!,
          id: `PRL-${sku}`,
          lineNo: index + 1,
          sku,
        })),
      }),
  };
}
