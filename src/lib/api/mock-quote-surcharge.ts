/**
 * Pricing plan 2026-12-03 §3–§4 for the mock quote save, kept out of `mock-quote-rules`: a line's surcharge per carton
 * with the reason the customer reads (both or neither, BE `QuoteRequests.Line`), the CARTON_SURCHARGE fee line the BE
 * derives per SKU (`perCarton × cartons`, at the goods line's VAT), and a plate fee's own VAT rate (0 to under 100).
 */

import { text } from "./mock-route-utils";

import type { MockFieldError } from "./mock-quote-refusal";
import type { MockQuoteFee } from "./mock-quote-store";

const MAX_PER_CARTON = 10_000_000;
const MAX_REASON = 200;

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};

export interface MockCartonSurcharge {
  cartonSurchargePerCarton: number | null;
  cartonSurchargeReason: string | null;
}

export function readCartonSurcharge(
  raw: unknown,
  i: number,
  errors: MockFieldError[],
): MockCartonSurcharge {
  const line = asRecord(raw);
  const value = line.cartonSurchargePerCarton;
  const reason = text(line.cartonSurchargeReason) || null;
  // BE `QuoteRequests.Line`: on a supplementary line amending an order line, 0 (no reason) removes the surcharge agreed.
  if (value === 0 && text(line.amendsOrderLineId) && reason === null)
    return { cartonSurchargePerCarton: null, cartonSurchargeReason: null };
  const per = typeof value === "number" && Number.isInteger(value) ? value : null;
  if (value != null && (per === null || per < 1 || per > MAX_PER_CARTON))
    errors.push({
      field: `lines[${i}].cartonSurchargePerCarton`,
      message: "Phụ phí là số nguyên VND từ 1 đến 10.000.000 đ / thùng.",
      code: "Range",
    });
  if ((per === null) !== (reason === null) || (reason?.length ?? 0) > MAX_REASON)
    errors.push({
      field: `lines[${i}].cartonSurchargeReason`,
      message:
        "Phụ phí theo thùng phải kèm lý do (tối đa 200 ký tự), không có phụ phí thì để trống.",
      code: "CartonSurcharge",
    });
  return { cartonSurchargePerCarton: per, cartonSurchargeReason: reason };
}

export function readPlateTaxRate(raw: unknown, i: number, errors: MockFieldError[]) {
  const value = asRecord(raw).taxRate;
  if (value == null) return null;
  if (typeof value !== "number" || value < 0 || value >= 100) {
    errors.push({
      field: `fees[${i}].taxRate`,
      message: "VAT từ 0 đến dưới 100.",
      code: "Range",
    });
    return null;
  }
  return value;
}

/** One CARTON_SURCHARGE fee per surcharged line (one line per SKU on a quote). */
export function cartonSurchargeFees(
  lines: readonly (MockCartonSurcharge & {
    sku: string;
    cartons: number;
    taxClass: string | null;
    taxRate: number | null;
  })[],
): MockQuoteFee[] {
  return lines.flatMap((line) =>
    line.cartonSurchargePerCarton === null
      ? []
      : [
          {
            id: crypto.randomUUID(),
            kind: "CARTON_SURCHARGE" as const,
            sku: line.sku,
            amount: line.cartonSurchargePerCarton * line.cartons,
            taxClass: line.taxClass,
            taxRate: line.taxRate,
            reason: line.cartonSurchargeReason,
            cartonSurchargePerCarton: line.cartonSurchargePerCarton,
            cartons: line.cartons,
          },
        ],
  );
}
