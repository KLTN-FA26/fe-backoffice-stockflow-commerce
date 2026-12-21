/**
 * MOQ of a pricing request line in the mock (HOP-DONG-API-L6 §F(1)): the first break of the standard price of the
 * variant the customer's SKU was drawn on, in cartons; null when that variant has no standard price. A line below it is
 * let through only with `belowMoqNote` (400 PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED, field `belowMoqNote`,
 * `details.skus`), as the BE does.
 */

import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { wf02Sku } from "./mock-quote-seed";
import { fail } from "./mock-route-utils";
import { findStandardPrice } from "./mock-standard-price-store";

import type { MockResponseShape } from "./mock-route-utils";

export function mockMoqOf(sku: string): number | null {
  const source = wf02Sku(sku)?.sourceSku ?? sku;
  const tiers = findStandardPrice(source)?.tiers ?? [];
  if (tiers.length === 0) return null;
  return Math.min(...tiers.map((tier) => tier.minQuantity));
}

/** The refusal for lines below their MOQ with no note (or a note too long), else null. */
export function belowMoqRefusal(
  lines: readonly { sku: string; cartons: number }[],
  note: string | null | undefined,
): MockResponseShape | null {
  const text = (note ?? "").trim();
  if (text.length > PRICING_REQUEST_LIMITS.belowMoqNoteMax)
    return fail(400, "VALIDATION_FAILED", "belowMoqNote", [
      { field: "belowMoqNote", message: "size must be between 0 and 500" },
    ]);
  const below = lines
    .filter((line) => {
      const moq = mockMoqOf(line.sku);
      return moq !== null && line.cartons < moq;
    })
    .map((line) => line.sku);
  if (below.length === 0 || text) return null;
  return fail(
    400,
    "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED",
    "A line is below its MOQ: say why in belowMoqNote",
    [{ field: "belowMoqNote", message: "required" }],
    { skus: below },
  );
}
