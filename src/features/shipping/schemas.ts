/**
 * Shipping (module 09) — zod DTO khớp BE PR #137 (SCRUM-288/292/293): `CarrierResponse`,
 * `ShipmentRowResponse`, `ShipmentResponse`.
 *
 * BE bật Jackson `non_null` → field null bị BỎ khỏi JSON nên field tuỳ chọn khai `.nullish()`; kiểu
 * nguyên thuỷ Java (int, long, boolean) luôn có mặt nên giữ bắt buộc. `BigDecimal` về dạng số JSON,
 * `Instant` về chuỗi ISO. Enum khoan dung (`.catch("UNKNOWN")`): giá trị BE thêm sau không làm hỏng
 * cả trang, màn hiện "Không rõ" và không mở thao tác nào.
 * Không có `trackingNumber` / `awb`: hãng là bên thứ ba (rescope 2026-10-06).
 */

import { z } from "zod";

import { CARRIER_STATUSES, PACKAGE_API_STATUSES, PACK_SHIPMENT_API_STATUSES } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

export const count = z.number().int().min(0);
export const measure = z.number().nonnegative();
export const isoInstant = z.iso.datetime({ offset: true });

export function tolerantEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.enum([...values, "UNKNOWN"]).catch("UNKNOWN");
}

/** `ShipmentStatus` của lô giao (docs 09 §5). */
export const shipmentStatusSchema = tolerantEnum(PACK_SHIPMENT_API_STATUSES);

/* ── Hãng vận chuyển ─────────────────────────────────────────────────── */

/** BE `CarrierResponse` — hãng trong danh mục (docs 09 §3: mã, tên, liên hệ, trạng thái; BE #569 bỏ `connection`). */
export const beCarrierSchema = z.object({
  carrierId: z.string(),
  code: z.string(),
  name: z.string(),
  contactName: z.string().nullish(),
  contactPhone: z.string().nullish(),
  status: tolerantEnum(CARRIER_STATUSES),
  version: z.number().int(),
});

export const beCarrierPageSchema = bePageSchema(beCarrierSchema);

/**
 * Mã + tên kho BE trả cạnh `warehouseId` (#286) — đọc được cả khi không có quyền xem danh mục kho, nên FE không phải tải
 * `/warehouses` chỉ để hiện tên. BE bỏ null khỏi JSON → vắng khi BE cũ chưa trả.
 */
export const warehouseRefFields = {
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
};

/* ── Lô giao ─────────────────────────────────────────────────────────── */

/** BE `ShipmentRowResponse` — không còn `deliveryMode` / COD (chỉ giao nguyên chuyến, không thu hộ — docs 09 BR-08). */
export const beShipmentRowSchema = z.object({
  shipmentId: z.string(),
  /** `<số đơn>-S<n>`. */
  code: z.string(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  warehouseId: z.string(),
  ...warehouseRefFields,
  status: shipmentStatusSchema,
  packageCount: count,
  /** Task xuất kho / đóng gói của đơn — đích của lối "in lại nhãn" (BE #137 bổ sung). */
  taskId: z.string().nullish(),
  carrierId: z.string().nullish(),
  carrierName: z.string().nullish(),
  /** Chuyến đang mở hoặc đã bàn giao; vắng khi lô chưa lên chuyến nào. */
  loadId: z.string().nullish(),
  loadCode: z.string().nullish(),
  /** Kế hoạch xếp xe còn hiệu lực đang giữ kiện của lô (BE #570); vắng khi lô chưa vào kế hoạch nào. */
  loadPlanId: z.string().nullish(),
  loadPlanCode: z.string().nullish(),
  /** Đợt giao của đơn mà lô chở hàng (BE: đợt của nhiệm vụ lấy hàng); vắng khi chưa rõ — thẻ đợt của đơn dùng để gắn liên kết. */
  deliveryBatchId: z.string().nullish(),
  partial: z.boolean(),
  readyAt: isoInstant.nullish(),
  handedOverAt: isoInstant.nullish(),
  outcomeAt: isoInstant.nullish(),
  failureReason: z.string().nullish(),
  /** Bàn giao trước khi có chuyến — không biên bản nào nêu lô này. */
  wholeOrderHandover: z.boolean(),
  version: z.number().int(),
});

export const beShipmentPageSchema = bePageSchema(beShipmentRowSchema);

/** BE `ShipmentResponse.Parcel`. */
export const beShipmentParcelSchema = z.object({
  packageId: z.string(),
  labelCode: z.string(),
  status: tolerantEnum(PACKAGE_API_STATUSES),
  weightKg: measure.nullish(),
  lengthCm: measure.nullish(),
  widthCm: measure.nullish(),
  heightCm: measure.nullish(),
});

/**
 * BE `ShipmentResponse.Step` — mỗi bước ghi nguồn (tay), người ghi và thời điểm (docs 09 BR-02). BE #569 bỏ
 * `carrierEventId`; `source` của bước mới luôn là `MANUAL`, dòng lịch sử cũ có thể còn đọc `CARRIER_WEBHOOK`.
 */
export const beShipmentStepSchema = z.object({
  status: shipmentStatusSchema,
  occurredAt: isoInstant,
  recordedBy: z.string().nullish(),
  recordedByName: z.string().nullish(),
  note: z.string().nullish(),
  source: z.string().nullish(),
});

/** BE `ShipmentResponse.ReasonCorrection` — lý do giao thất bại quản lý kho đã sửa (docs 09 edge hoàn hàng). */
export const beReasonCorrectionSchema = z.object({
  fromReason: z.string(),
  fromNote: z.string().nullish(),
  toReason: z.string(),
  toNote: z.string().nullish(),
  reason: z.string(),
  correctedBy: z.string().nullish(),
  correctedByName: z.string().nullish(),
  correctedAt: isoInstant,
});

/** BE `ShipmentResponse` — lô giao kèm kiện và lịch sử (chỉ nhân viên xem). */
export const beShipmentSchema = z.object({
  shipment: beShipmentRowSchema,
  taskId: z.string().nullish(),
  partialNote: z.string().nullish(),
  /** Ghi chú nội bộ của lần giao thất bại — không hiện cho khách. */
  failureNote: z.string().nullish(),
  cancelledAt: isoInstant.nullish(),
  packages: z.array(beShipmentParcelSchema),
  timeline: z.array(beShipmentStepSchema),
  reasonCorrections: z.array(beReasonCorrectionSchema).default([]),
  /**
   * Audit r3 EINV-1 (BE r3b `ShipmentDetail.undoneDeliveredAt`): lô đang "giao thất bại" do Quản lý kho sửa từ "đã giao" —
   * thời điểm của lần giao bị sửa đó. Sửa ngược về "đã giao" mà không gửi `deliveredAt` thì BE lấy lại đúng thời điểm này;
   * ngày khác ngày này là một lần giao mới (hoá đơn cũ bị giảm về 0, lập hoá đơn mới). Null / vắng (BE cũ) với lô khác.
   */
  undoneDeliveredAt: isoInstant.nullish(),
});
