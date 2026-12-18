/**
 * Báo giá đã lưu → giá trị form sửa (đối xứng với `toQuoteBody` của `form-body.ts`). Thuần — không gọi API.
 */

import type { Quote, QuoteFormValues } from "./types";

/**
 * Giá một thùng của dòng đã lưu (F3): BE trả `cartonPrice`; dòng cũ một bậc thì quy ngược (đơn giá × cái / thùng). Dòng
 * cũ nhiều bậc: "" — EditQuote nhận đúng một giá mỗi dòng (HOP-DONG-API 2026-12-18 §6.2), nên Sale nhập giá một thùng.
 */
function cartonPriceOf(line: Quote["lines"][number]): string {
  if (line.tiers.length > 1) return "";
  if (line.cartonPrice != null) return String(line.cartonPrice);
  const only = line.tiers.length === 1 ? line.tiers[0] : undefined;
  return only && line.unitsPerCarton
    ? String(Math.round(only.unitPrice * line.unitsPerCarton))
    : "";
}

/** Báo giá nháp → giá trị form. */
export function toQuoteFormValues(quote: Quote): QuoteFormValues {
  return {
    validUntil: new Date(quote.validUntil).toLocaleDateString("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
    }),
    terms: quote.terms ?? "",
    lines: quote.lines.map((line) => ({
      lineId: line.id,
      sku: line.sku,
      cartons: line.cartons != null ? String(line.cartons) : "",
      cartonPrice: cartonPriceOf(line),
      unitsPerCarton: line.unitsPerCarton ?? null,
      amendsOrderLineId: amendedOrderLine(quote, line.id),
      cartonSurchargePerCarton: textOf(line.cartonSurchargePerCarton),
      cartonSurchargeReason: line.cartonSurchargeReason ?? "",
      cartonSurchargeSaved: textOf(line.cartonSurchargePerCarton),
    })),
    // A fee of a SKU the BE now REFUSES is not offered again: the save would answer 400 `fees[i].sku` (ADR-0021).
    plateFees: quote.fees
      .filter((fee) => fee.kind === "PLATE_FEE" && fee.sku && !plateRefused(quote, fee.sku))
      .map((fee) => ({
        sku: fee.sku ?? "",
        amount: textOf(fee.amount),
        taxRate: textOf(fee.taxRate),
      })),
    removedOrderLineIds: (quote.supplement?.removals ?? []).map((removal) => removal.orderLineId),
  };
}

const textOf = (value: number | null | undefined) => (value != null ? String(value) : "");

const plateRefused = (quote: Quote, sku: string) =>
  (quote.priceCheck?.plateFees ?? []).some(
    (check) =>
      check.decision === "REFUSED" && check.sku.trim().toUpperCase() === sku.trim().toUpperCase(),
  );

/** Báo giá bổ sung (§6): dòng đơn mà dòng báo giá `lineId` giữ / đổi; "" với dòng thêm hay báo giá thường. */
function amendedOrderLine(quote: Quote, lineId: string): string {
  if (quote.supplement?.kind !== "SUPPLEMENT") return "";
  return quote.supplement.lines.find((line) => line.lineId === lineId)?.orderLineId ?? "";
}
