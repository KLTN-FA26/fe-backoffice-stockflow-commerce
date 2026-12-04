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

export { toQuoteFormValues } from "./form-values";

import type { QuoteFormOutput, QuoteFormValues, QuoteLineFormValues, QuoteSaveBody } from "./types";

/** Ngày hết hiệu lực điền sẵn (`YYYY-MM-DD`, giờ VN). */
export function defaultValidUntil(today = todayVn()): string {
  return format(addDays(parseISO(today), QUOTE_DEFAULT_VALIDITY_DAYS), "yyyy-MM-dd");
}

/** Ngày hết hiệu lực (theo giờ VN) → Instant cuối ngày. */
export function endOfDayVn(day: string): string {
  return new Date(`${day}T23:59:59+07:00`).toISOString();
}

/** The save body, checked against the strict mirror of `QuoteRequests.Create` / `Edit` before it leaves. */
/**
 * A supplementary line amending an order line whose saved surcharge Sales cleared: send 0 — the BE removes the surcharge
 * agreed, while an omitted one keeps it (`QuoteRequests.Line.cartonSurchargePerCarton`). Anywhere else 0 is refused.
 */
function clearsAgreedSurcharge(
  line: Pick<
    QuoteLineFormValues,
    "amendsOrderLineId" | "cartonSurchargePerCarton" | "cartonSurchargeSaved"
  >,
): boolean {
  return !!line.amendsOrderLineId && !line.cartonSurchargePerCarton && !!line.cartonSurchargeSaved;
}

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
    ...(values.projectId ? { projectId: values.projectId } : {}),
    ...(values.removedOrderLineIds?.length
      ? { removedOrderLineIds: values.removedOrderLineIds }
      : {}),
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
        ...(line.amendsOrderLineId ? { amendsOrderLineId: line.amendsOrderLineId } : {}),
        // Pricing plan §4: phụ phí / thùng khách trả kèm lý do — gửi lại mỗi lần lưu, không thì BE bỏ phụ phí.
        ...(line.cartonSurchargePerCarton
          ? {
              cartonSurchargePerCarton: Number(line.cartonSurchargePerCarton),
              cartonSurchargeReason: line.cartonSurchargeReason ?? "",
            }
          : clearsAgreedSurcharge(line)
            ? { cartonSurchargePerCarton: 0 }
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
        // Pricing plan §3: VAT riêng của phí khuôn; trống = BE lấy theo bảng mặc định, không có thì VAT chuẩn.
        ...(fee.taxRate ? { taxRate: Number(fee.taxRate) } : {}),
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
  amendsOrderLineId: "",
  cartonSurchargePerCarton: "",
  cartonSurchargeReason: "",
};

export function emptyQuoteForm(customerId = "", projectId = ""): QuoteFormValues {
  return {
    customerId,
    projectId,
    projectOptional: false,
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
    removedOrderLineIds: [],
  };
}
