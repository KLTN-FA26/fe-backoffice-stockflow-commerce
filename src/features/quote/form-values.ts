/**
 * Báo giá đã lưu → giá trị form lập / sửa (đối xứng với `toQuoteBody` của `form-body.ts`). Thuần — không gọi API.
 */

import { defaultBatchSplit } from "./shipping-estimate-rules";

import type { Quote, QuoteFormValues } from "./types";

/** A stored split as form cells: `[]` when it is the even split (the form keeps following the cartons then). */
function splitCells(line: Quote["lines"][number], batches: number): string[] {
  const stored = line.batchCartons ?? [];
  const even = defaultBatchSplit(line.cartons ?? 0, batches);
  const same = stored.length === even.length && stored.every((value, k) => value === even[k]);
  return stored.length === 0 || same ? [] : stored.map(String);
}

/**
 * Giá một thùng của dòng đã lưu (F3): BE trả `cartonPrice`; dòng cũ chỉ một bậc thì quy ngược (đơn giá × cái / thùng) — cùng
 * một giá, nay đọc theo thùng. Dòng cũ nhiều bậc: "" (bậc giá giữ chỉ xem cho tới khi Sale nhập giá thùng).
 */
function cartonPriceOf(line: Quote["lines"][number]): string {
  // BE-API F3: `cartonPrice` = giá một cái ở số thùng của dòng × cái / thùng, kể cả dòng nhiều bậc — dòng đó giữ bậc.
  if (line.tiers.length > 1) return "";
  if (line.cartonPrice != null) return String(line.cartonPrice);
  const only = line.tiers.length === 1 ? line.tiers[0] : undefined;
  return only && line.unitsPerCarton
    ? String(Math.round(only.unitPrice * line.unitsPerCarton))
    : "";
}

/** Báo giá nháp → giá trị form. Bậc giá cũ (nhiều bậc) giữ nguyên khi sửa nếu Sale không nhập giá một thùng. */
export function toQuoteFormValues(quote: Quote): QuoteFormValues {
  const batches = quote.plannedDeliveryBatches ?? 1;
  return {
    customerId: quote.customerId,
    projectId: quote.projectId ?? "",
    // Nháp cũ chưa có dự án (BE `noProject`): lưu được không cần dự án, gắn một lần nếu Sale chọn.
    projectOptional: !quote.projectId,
    validUntil: new Date(quote.validUntil).toLocaleDateString("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
    }),
    requestedDeliveryDate: quote.requestedDeliveryDate ?? "",
    terms: quote.terms ?? "",
    lines: quote.lines.map((line) => ({
      sku: line.sku,
      cartons: line.cartons != null ? String(line.cartons) : "",
      cartonPrice: cartonPriceOf(line),
      unitsPerCarton: line.unitsPerCarton ?? null,
      tiers: cartonPriceOf(line)
        ? []
        : line.tiers.map((tier) => ({
            minQuantity: String(tier.minQuantity),
            unitPrice: String(tier.unitPrice),
          })),
      batchCartons: splitCells(line, batches),
      shippingSurchargePerCarton:
        line.shippingSurchargePerCarton != null ? String(line.shippingSurchargePerCarton) : "",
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
    plannedDeliveryBatches: String(batches),
    deliveryAddressId: quote.deliveryAddressId ?? "",
    originWarehouseId: quote.originWarehouseId ?? "",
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
