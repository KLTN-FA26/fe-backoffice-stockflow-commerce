/**
 * Đổi qua lại giữa form báo giá và body `QuoteRequests.Create` / `Edit` của BE (origin/develop 438fe6fb, + phí vận chuyển
 * theo ngân sách xe — HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q1), và form địa chỉ mới → `SaveAddressRequest`.
 * Thuần — không gọi API.
 */

import { addDays, format, parseISO } from "date-fns";

import { QUOTE_DEFAULT_VALIDITY_DAYS } from "@/constants/numbers";

import { todayVn } from "./form-schemas";
import { quoteSaveBodySchema } from "./request-schemas";
import { defaultBatchSplit, effectiveSplit, plannedBatchesOf } from "./shipping-estimate-rules";

import type {
  Quote,
  QuoteFormOutput,
  QuoteFormValues,
  QuoteLineFormValues,
  QuoteSaveBody,
} from "./types";

/** Ngày hết hiệu lực điền sẵn (`YYYY-MM-DD`, giờ VN). */
export function defaultValidUntil(today = todayVn()): string {
  return format(addDays(parseISO(today), QUOTE_DEFAULT_VALIDITY_DAYS), "yyyy-MM-dd");
}

/** Ngày hết hiệu lực (theo giờ VN) → Instant cuối ngày. */
export function endOfDayVn(day: string): string {
  return new Date(`${day}T23:59:59+07:00`).toISOString();
}

/** The save body, checked against the strict mirror of `QuoteRequests.Create` / `Edit` before it leaves. */
export function toQuoteBody(values: QuoteFormOutput): QuoteSaveBody {
  const skus = new Set(values.lines.map((line) => line.sku.trim().toUpperCase()));
  const batches = plannedBatchesOf(values.plannedDeliveryBatches);
  return quoteSaveBodySchema.parse({
    validUntil: endOfDayVn(values.validUntil),
    ...(values.terms ? { terms: values.terms } : {}),
    ...(values.requestedDeliveryDate
      ? { requestedDeliveryDate: values.requestedDeliveryDate }
      : {}),
    // VC-10 (HOP-DONG-API §1.2): luôn gửi số đợt (mặc định 1) và số thùng từng đợt của mọi dòng.
    plannedDeliveryBatches: batches,
    // §1.7: có địa chỉ thì tỉnh là tỉnh của địa chỉ (form điền khi chọn); chưa có địa chỉ thì nháp ước lượng theo tỉnh.
    ...(values.deliveryProvinceCode && values.deliveryProvinceName
      ? {
          deliveryProvinceCode: values.deliveryProvinceCode,
          deliveryProvinceName: values.deliveryProvinceName,
        }
      : {}),
    ...(values.deliveryAddressId ? { deliveryAddressId: values.deliveryAddressId } : {}),
    ...(values.originWarehouseId ? { originWarehouseId: values.originWarehouseId } : {}),
    lines: values.lines.map((line) => {
      const cartons = Number(line.cartons);
      return {
        sku: line.sku.trim().toUpperCase(),
        cartons,
        // F3: giá một thùng thay mọi bậc giá; dòng cũ chưa nhập giá thùng giữ bậc giá đã chụp.
        ...(line.cartonPrice
          ? { cartonPrice: Number(line.cartonPrice) }
          : line.tiers.length
            ? {
                tiers: line.tiers.map((tier) => ({
                  minQuantity: Number(tier.minQuantity),
                  unitPrice: Number(tier.unitPrice),
                })),
              }
            : {}),
        batchCartons: effectiveSplit(line, batches) ?? defaultBatchSplit(cartons, batches),
        // VC-2 (§1.6): phụ phí / thùng; trống = chưa nhập (BE chặn lúc gửi, không chặn lúc lưu nháp).
        ...(line.shippingSurchargePerCarton !== ""
          ? { shippingSurchargePerCarton: Number(line.shippingSurchargePerCarton) }
          : {}),
      };
    }),
    // 14 BR-17: phí khuôn do BE tự thêm; FE chỉ gửi lại số tiền (bỏ trống = chưa định giá). Không còn phí vận chuyển gõ
    // tay: BE tính dòng phí từ phụ phí (VC-1, §1.6 — gõ tay bên cạnh phụ phí bị 400 QUOTE_SHIPPING_FEE_DERIVED).
    fees: values.plateFees
      .filter((fee) => skus.has(fee.sku.toUpperCase()))
      .map((fee) => ({
        kind: "PLATE_FEE" as const,
        sku: fee.sku,
        ...(fee.amount ? { amount: Number(fee.amount) } : {}),
      })),
  });
}

export const EMPTY_LINE: QuoteLineFormValues = {
  sku: "",
  cartons: "",
  cartonPrice: "",
  tiers: [],
  batchCartons: [],
  shippingSurchargePerCarton: "",
};

export function emptyQuoteForm(customerId = ""): QuoteFormValues {
  return {
    customerId,
    validUntil: defaultValidUntil(),
    requestedDeliveryDate: "",
    terms: "",
    lines: [EMPTY_LINE],
    plateFees: [],
    plannedDeliveryBatches: "1",
    deliveryAddressId: "",
    originWarehouseId: "",
    deliveryProvinceCode: "",
    deliveryProvinceName: "",
  };
}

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
    })),
    plateFees: quote.fees
      .filter((fee) => fee.kind === "PLATE_FEE" && fee.sku)
      .map((fee) => ({ sku: fee.sku ?? "", amount: fee.amount != null ? String(fee.amount) : "" })),
    plannedDeliveryBatches: String(batches),
    deliveryAddressId: quote.deliveryAddressId ?? "",
    originWarehouseId: quote.originWarehouseId ?? "",
    deliveryProvinceCode: quote.deliveryProvinceCode ?? "",
    deliveryProvinceName: quote.deliveryProvinceName ?? "",
  };
}
