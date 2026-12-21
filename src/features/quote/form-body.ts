/**
 * Form báo giá → body EditQuote của BE (HOP-DONG-API 2026-12-18 §6.2). Thuần — không gọi API.
 */

import { addDays, format, parseISO } from "date-fns";

import { QUOTE_DEFAULT_VALIDITY_DAYS } from "@/constants/numbers";

import { todayVn } from "./form-schemas";
import { quoteSaveBodySchema } from "./request-schemas";

export { toQuoteFormValues } from "./form-values";

import type { QuoteFormOutput, QuoteLineFormValues, QuoteSaveBody } from "./types";

/** Ngày hết hiệu lực điền sẵn (`YYYY-MM-DD`, giờ VN). */
export function defaultValidUntil(today = todayVn()): string {
  return format(addDays(parseISO(today), QUOTE_DEFAULT_VALIDITY_DAYS), "yyyy-MM-dd");
}

/** Ngày hết hiệu lực (theo giờ VN) → Instant cuối ngày. */
export function endOfDayVn(day: string): string {
  return new Date(`${day}T23:59:59+07:00`).toISOString();
}

/**
 * A supplementary line amending an order line whose saved surcharge Sales cleared: send 0 — the BE removes the surcharge
 * agreed, while an omitted one keeps it. Anywhere else 0 is refused.
 */
function clearsAgreedSurcharge(
  line: Pick<
    QuoteLineFormValues,
    "amendsOrderLineId" | "cartonSurchargePerCarton" | "cartonSurchargeSaved"
  >,
): boolean {
  return !!line.amendsOrderLineId && !line.cartonSurchargePerCarton && !!line.cartonSurchargeSaved;
}

/**
 * The save body, checked against the strict mirror of EditQuote before it leaves. Lines, cartons, batches, address and
 * project are the pricing request's and are never sent. A supplementary line whose order line Sales removed is left out
 * (it goes in `removedOrderLineIds`).
 */
export function toQuoteBody(values: QuoteFormOutput): QuoteSaveBody {
  const removed = new Set(values.removedOrderLineIds ?? []);
  const lines = values.lines.filter(
    (line) => !line.amendsOrderLineId || !removed.has(line.amendsOrderLineId),
  );
  const skus = new Set(lines.map((line) => line.sku.trim().toUpperCase()));
  return quoteSaveBodySchema.parse({
    validUntil: endOfDayVn(values.validUntil),
    ...(values.terms ? { terms: values.terms } : {}),
    ...(removed.size ? { removedOrderLineIds: [...removed] } : {}),
    lines: lines.map((line) => ({
      lineId: line.lineId,
      cartonPrice: Number(line.cartonPrice),
      // Pricing plan §4: "Phụ phí" / thùng kèm lý do — gửi lại mỗi lần lưu, không thì BE bỏ phụ phí.
      ...(line.cartonSurchargePerCarton
        ? {
            cartonSurchargePerCarton: Number(line.cartonSurchargePerCarton),
            cartonSurchargeReason: line.cartonSurchargeReason ?? "",
          }
        : clearsAgreedSurcharge(line)
          ? { cartonSurchargePerCarton: 0 }
          : {}),
    })),
    // 14 BR-17: phí khuôn do BE tự thêm; FE chỉ gửi lại số tiền (bỏ trống = chưa định giá).
    fees: values.plateFees
      .filter((fee) => skus.has(fee.sku.toUpperCase()))
      .map((fee) => ({
        kind: "PLATE_FEE" as const,
        sku: fee.sku,
        ...(fee.amount ? { amount: Number(fee.amount) } : {}),
        // Pricing plan §3: VAT riêng của phí khuôn; trống = BE lấy theo bảng mặc định, không có thì VAT chuẩn.
        ...(fee.taxRate ? { taxRate: Number(fee.taxRate) } : {}),
      })),
  });
}
