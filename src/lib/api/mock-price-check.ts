/**
 * Mock of `POST /quotes/price-check` (BE `QuotePriceCheckController`, HOP-DONG-API 2026-12-18 §6.8): the body names the
 * pricing request and one price per line (`lineId`, `cartonPrice`); SKU and cartons are the line's, read from the quote
 * holding it. Each line is read against the band of its SKU's cost at the SKU's cartons; per carton. Nothing is saved. A SKU
 * with no cost sheet answers NO_COST (no band).
 */
import { priceCheckRequestSchema } from "@/features/quote/quote-costing-schemas";

import { mockBandAt, mockNeedsApproval, mockVerdict } from "./mock-cost-store";
import { mockQuotes } from "./mock-quote-store";
import { fail, ok, validationFailed } from "./mock-route-utils";

export async function mockPriceCheck(body: unknown) {
  const parsed = priceCheckRequestSchema.safeParse(body);
  if (!parsed.success) return validationFailed("lines", "Dòng kiểm giá chưa hợp lệ.");
  const quote = mockQuotes().find((item) =>
    parsed.data.lines.every((input) => item.lines.some((line) => line.id === input.lineId)),
  );
  if (!quote) return fail(404, "PRICING_REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu giá");
  const skuCartons = new Map<string, number>();
  for (const line of quote.lines)
    skuCartons.set(line.sku, (skuCartons.get(line.sku) ?? 0) + line.cartons);
  const tiers = parsed.data.lines.map((input) => {
    const line = quote.lines.find((item) => item.id === input.lineId)!;
    const reading = mockBandAt(line.sku, skuCartons.get(line.sku) ?? line.cartons);
    const unitPrice = input.cartonPrice === null ? null : input.cartonPrice / line.unitsPerCarton;
    return {
      lineNo: line.lineNo,
      sku: line.sku,
      cartons: line.cartons,
      floorCartonPrice: reading.band ? reading.band.floor * line.unitsPerCarton : null,
      suggestedCartonPrice: reading.band ? reading.band.suggested * line.unitsPerCarton : null,
      costValidUntil: reading.band?.costValidUntil ?? null,
      verdict: mockVerdict(reading, unitPrice),
    };
  });
  return ok({
    customerId: quote.customerId,
    needsApproval: tiers.some((tier) => mockNeedsApproval(tier.verdict)),
    ready: tiers.every((tier) => tier.floorCartonPrice !== null),
    tiers,
  });
}

/**
 * BE `QuoteFloorCheck.measuredAt`: the charged break (largest start not above the SKU's cartons) is read at the SKU's
 * cartons; every other break at its own start.
 */
export function measuredAt(starts: readonly number[], start: number, skuCartons: number): number {
  const charged = starts
    .filter((item) => item <= skuCartons)
    .reduce<number | null>((max, item) => (max === null || item > max ? item : max), null);
  return charged !== null && charged === start ? skuCartons : start;
}
