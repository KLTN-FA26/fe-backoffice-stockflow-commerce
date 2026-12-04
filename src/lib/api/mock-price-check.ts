import { PRICE_CHECK_VERDICT, PRICE_REFERENCE_SOURCE } from "@/constants/statuses";

import { linePriceCheckInput } from "@/features/quote/line-price-check-schemas";

import { findCustomerPrice } from "./mock-customer-price-store";
import { findMockCustomer } from "./mock-customer-store";
import { pricingMock } from "./mock-pricing-store";
import { wf02Sku } from "./mock-quote-seed";
import { fail, ok, validationFailed } from "./mock-route-utils";
import { findMockVariantBySku } from "./mock-routes-variants";
import { findStandardPrice } from "./mock-standard-price-store";

const at = (tiers: { minQuantity: number; unitPrice: string }[], cartons: number) => {
  const tier = [...tiers]
    .sort((a, b) => b.minQuantity - a.minQuantity)
    .find((t) => t.minQuantity <= cartons);
  return tier ? Number(tier.unitPrice) : null;
};
export async function mockPriceCheck(body: unknown) {
  const parsed = linePriceCheckInput.safeParse(body);
  if (!parsed.success) return validationFailed("lines", "Dòng kiểm giá chưa hợp lệ.");
  const { customerId } = parsed.data;
  if (!(await findMockCustomer(customerId)))
    return fail(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng");
  const thresholdPercent = pricingMock.threshold.thresholdPercent;
  const lines = [];
  for (const input of parsed.data.lines) {
    const sku = input.sku.trim().toUpperCase();
    const own = wf02Sku(sku);
    const variant = await findMockVariantBySku(sku);
    if (!own && !variant) return fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy SKU");
    if (!own?.unitsPerCarton) return fail(409, "CARTON_SPEC_MISSING", "SKU chưa có quy cách thùng");
    const unitsPerCarton = own.unitsPerCarton;
    const customer = findCustomerPrice(customerId, sku);
    const standard = findStandardPrice(own.sourceSku);
    const customerPrice = customer ? at(customer.tiers, input.cartons) : null;
    const standardPrice = standard ? at(standard.tiers, input.cartons) : null;
    const referenceUnitPrice = customerPrice ?? standardPrice;
    const referenceSource =
      customerPrice !== null
        ? PRICE_REFERENCE_SOURCE.CUSTOMER_PRICE
        : standardPrice !== null
          ? PRICE_REFERENCE_SOURCE.STANDARD_PRICE
          : null;
    const floorUnitPrice =
      referenceUnitPrice === null
        ? null
        : Math.ceil((referenceUnitPrice * (100 - thresholdPercent)) / 100);
    const enteredUnitPrice = input.cartonPrice === null ? null : input.cartonPrice / unitsPerCarton;
    const verdict =
      referenceUnitPrice === null
        ? PRICE_CHECK_VERDICT.NO_REFERENCE
        : input.cartonPrice === null
          ? PRICE_CHECK_VERDICT.NOT_PRICED
          : enteredUnitPrice !== null &&
              (referenceUnitPrice - enteredUnitPrice) * 100 > thresholdPercent * referenceUnitPrice
            ? PRICE_CHECK_VERDICT.BELOW_FLOOR
            : PRICE_CHECK_VERDICT.WITHIN;
    lines.push({
      sku,
      cartons: input.cartons,
      unitsPerCarton,
      referenceSource,
      referenceUnitPrice,
      referenceCartonPrice:
        referenceUnitPrice === null ? null : referenceUnitPrice * unitsPerCarton,
      floorUnitPrice,
      floorCartonPrice: floorUnitPrice === null ? null : floorUnitPrice * unitsPerCarton,
      enteredCartonPrice: input.cartonPrice,
      enteredUnitPrice,
      cartonPriceDivisible: input.cartonPrice === null || input.cartonPrice % unitsPerCarton === 0,
      discountPercent:
        referenceUnitPrice === null || referenceUnitPrice === 0 || enteredUnitPrice === null
          ? null
          : Math.round((1 - enteredUnitPrice / referenceUnitPrice) * 10000) / 100,
      verdict,
      needsApproval:
        verdict === PRICE_CHECK_VERDICT.BELOW_FLOOR || verdict === PRICE_CHECK_VERDICT.NO_REFERENCE,
    });
  }
  return ok({
    customerId,
    thresholdPercent,
    needsApproval: lines.some((l) => l.needsApproval),
    lines,
  });
}
