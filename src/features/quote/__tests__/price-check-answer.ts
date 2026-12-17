import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import type { RouteHandler } from "@/test/api-screen";

interface Band {
  /** Per carton (BE `PriceCheckResponses.Tier`). */
  floor: number;
  suggested: number;
}

/**
 * A `POST /quotes/price-check` route for screen tests (ADR-0021): every asked line gets the band given (per carton) and
 * the verdict the BE would give its price - none typed NOT_PRICED, from the suggestion AT_OR_ABOVE_SUGGESTED, from the
 * floor DISCRETION, below it BELOW_FLOOR. With no band, every line reads NO_COST and the answer is not ready.
 */
export function priceCheckRoute(band: Band | null): Record<string, RouteHandler> {
  return {
    [QUOTE_PRICE_CHECK.path]: (_params, body) => {
      const request = body as {
        customerId: string;
        lines: { sku: string; cartons: number; cartonPrice: number | null }[];
      };
      const tiers = request.lines.map((line, index) => ({
        lineNo: index + 1,
        sku: line.sku,
        cartons: line.cartons,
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
        customerId: request.customerId,
        needsApproval: tiers.some((tier) => tier.verdict === "BELOW_FLOOR"),
        ready: band !== null,
        tiers,
      };
    },
  };
}
