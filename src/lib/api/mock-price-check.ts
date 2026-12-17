/**
 * Mock of `POST /quotes/price-check` (BE `QuotePriceCheckController`, ADR-0021): each line's own break and its further
 * breaks read against the band of the SKU's cost at their cartons; per carton. Nothing is saved.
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
  for (const [index, input] of parsed.data.lines.entries()) {
    const sku = input.sku.trim().toUpperCase();
    const own = wf02Sku(sku);
    const variant = await findMockVariantBySku(sku);
    if (!own && !variant) return fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy SKU");
    if (!own?.unitsPerCarton) return fail(409, "CARTON_SPEC_MISSING", "SKU chưa có quy cách thùng");
    const unitsPerCarton = own.unitsPerCarton;
    const breaks = [
      { cartons: input.cartons, cartonPrice: input.cartonPrice },
      ...(input.tiers ?? []),
    ];
    for (const item of breaks) {
      const reading = mockBandAt(sku, item.cartons);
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
