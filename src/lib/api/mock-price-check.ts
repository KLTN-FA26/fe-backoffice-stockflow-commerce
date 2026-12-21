/**
 * Mock of `POST /quotes/price-check` (BE `QuotePriceCheckController`, `PriceReferenceService.check`, ADR-0021): a line
 * with no further breaks is its own break; with them, those breaks only. Each is read against the band of the SKU's
 * cost where `measuredAt` says; per carton. Nothing is saved. A SKU with no cost sheet answers NO_COST (no band).
 */
import { linePriceCheckInput } from "@/features/quote/line-price-check-schemas";

import { mockBandAt, mockNeedsApproval, mockVerdict } from "./mock-cost-store";
import { findMockCustomer } from "./mock-customer-store";
import { wf02Sku } from "./mock-quote-seed";
import { fail, ok, validationFailed } from "./mock-route-utils";
import { findMockVariantBySku } from "./mock-routes-variants";

export async function mockPriceCheck(body: unknown) {
  const parsed = linePriceCheckInput.safeParse(body);
  if (!parsed.success) return validationFailed("lines", "Dòng kiểm giá chưa hợp lệ.");
  const { customerId } = parsed.data;
  if (!(await findMockCustomer(customerId)))
    return fail(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng");
  const tiers = [];
  // BE `PriceReferenceService.check`: the charged break of a SKU is read at its cartons over every line.
  const skuCartons = new Map<string, number>();
  for (const input of parsed.data.lines) {
    const sku = input.sku.trim().toUpperCase();
    skuCartons.set(sku, (skuCartons.get(sku) ?? 0) + input.cartons);
  }
  for (const [index, input] of parsed.data.lines.entries()) {
    const sku = input.sku.trim().toUpperCase();
    const own = wf02Sku(sku);
    const variant = await findMockVariantBySku(sku);
    if (!own && !variant) return fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy SKU");
    if (!own?.unitsPerCarton) return fail(409, "CARTON_SPEC_MISSING", "SKU chưa có quy cách thùng");
    const unitsPerCarton = own.unitsPerCarton;
    // No further breaks: the line's own break; else the breaks only (the line's own price is not read).
    const breaks =
      input.tiers && input.tiers.length > 0
        ? input.tiers
        : [{ cartons: input.cartons, cartonPrice: input.cartonPrice }];
    const starts = breaks.map((item) => item.cartons);
    for (const item of breaks) {
      const at = measuredAt(starts, item.cartons, skuCartons.get(sku) ?? input.cartons);
      const reading = mockBandAt(sku, at);
      const unitPrice = item.cartonPrice === null ? null : item.cartonPrice / unitsPerCarton;
      tiers.push({
        lineNo: index + 1,
        sku,
        cartons: item.cartons,
        floorCartonPrice: reading.band ? reading.band.floor * unitsPerCarton : null,
        suggestedCartonPrice: reading.band ? reading.band.suggested * unitsPerCarton : null,
        costValidUntil: reading.band?.costValidUntil ?? null,
        verdict: mockVerdict(reading, unitPrice),
      });
    }
  }
  return ok({
    customerId,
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
