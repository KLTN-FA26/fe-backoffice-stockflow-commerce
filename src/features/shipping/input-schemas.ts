/**
 * Shipping — Input schemas (Thử quét, mã vận đơn, xác nhận bàn giao, gỡ lô khỏi xe, huỷ đặt xe, kết quả giao; đặt xe ở
 * `booking-input-schema.ts`). Giới hạn độ dài theo BE `WaybillRequest` / `HandoverRequest` / `ShipmentRemovalRequest` /
 * `CancelLoadRequest` / `DeliveryOutcomeRequest`. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import {
  DELIVERY_OUTCOMES,
  ORDER_DELIVERY_FAILURE_REASONS,
  SHIPPING_FIELD_MESSAGES as MSG,
  SHIPPING_LIMITS,
} from "@/constants";

/** Mã vạch kiện chỉ gồm ký tự ASCII in được, không khoảng trắng. */
export const PRINTABLE_ASCII = /^[\x21-\x7E]+$/;
const L = SHIPPING_LIMITS;

/** Ô tuỳ chọn: cắt khoảng trắng, rỗng → `undefined` (BE bỏ qua field vắng, không nhận chuỗi rỗng). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, MSG.tooLong)
    .optional()
    .transform((value) => value || undefined);

/**
 * "Thử quét" trên chuyến (BE `GET loads/{id}/scan-preview?code=`, SPEC 04/12/2026 §4.1): không ghi gì. BE 400 khi trống hoặc
 * quá 64 ký tự → chặn sớm; mã giữ nguyên (BE so không phân biệt hoa thường), bộ gõ có dấu không chặn — BE trả "Không nhận
 * ra mã" là đủ.
 */
export const scanPreviewInputSchema = z.object({
  code: z.string().trim().min(1, MSG.scanRequired).max(L.scanPreviewCodeMax, MSG.scanTooLong),
});

/**
 * Xác nhận bàn giao bằng bộ chứng từ đã in (BE `HandoverRequest`, SPEC 04/12/2026 §4.3, BR-18 / BR-37): `printId` của lần
 * in mới nhất, `confirmedDocuments` = khoá của MỌI chứng từ của lần in đó (BE 409 LOAD_DOCUMENTS_NOT_CONFIRMED nếu thiếu —
 * form chặn sớm bằng việc nút chỉ mở khi tick đủ), `note` tuỳ chọn ≤ 500. Chữ ký nằm trên giấy: không người ký, không mã
 * biên bản. Backend phải re-check.
 */
export function handoverConfirmInputSchema(documentKeys: readonly string[]) {
  return z.object({
    confirmedDocuments: z
      .array(z.string().max(80))
      .refine(
        (keys) => documentKeys.length > 0 && documentKeys.every((key) => keys.includes(key)),
        MSG.documentsNotTicked,
      ),
    note: optionalText(L.noteMax),
  });
}

/** "Gỡ lô khỏi xe" (BE `ShipmentRemovalRequest`, BR-40): 1–50 lô của biên bản xe, ghi chú tuỳ chọn ≤ 500. */
export const shipmentRemovalInputSchema = z.object({
  shipmentIds: z.array(z.string()).min(1, MSG.removalNoShipment).max(L.removalMaxShipments),
  note: optionalText(L.noteMax),
});

/** Mã vận đơn của hãng (BE `DispatchLoad.WAYBILL` `^[!-~]{1,64}$`): 1-64 ký tự in được, không khoảng trắng. */
const waybillNo = z
  .string()
  .trim()
  .min(1, MSG.waybillRequired)
  .max(L.waybillNoMax, MSG.waybillInvalid)
  .regex(PRINTABLE_ASCII, MSG.waybillInvalid);

/**
 * Nhập tay mã vận đơn của một chuyến (BE `WaybillRequest`, docs 09 §4.4 (3)). Trước khi rời kho: kèm biển số / tài xế
 * nếu biết. SAU khi rời kho là sửa mã (BR-24): chỉ đổi mã, bắt buộc lý do — biển số / tài xế đã nằm trên biên bản hai bên
 * ký nên không gửi.
 */
export function waybillInputSchema(afterDeparture: boolean) {
  return z.object({
    waybillNo,
    vehiclePlate: optionalText(L.vehiclePlateMax),
    driverName: optionalText(L.driverNameMax),
    driverPhone: optionalText(L.driverPhoneMax),
    reason: afterDeparture
      ? z.string().trim().min(1, MSG.waybillReasonRequired).max(L.cancelReasonMax, MSG.tooLong)
      : optionalText(L.cancelReasonMax),
  });
}

/**
 * Nhập tài xế của một chuyến (BE `DriverRequest`, WF4-DRIVER; docs 09 §4.2 bước 6 và 8): tên bắt buộc (BE 400 nếu trống,
 * tối đa 120), SĐT tuỳ chọn (tối đa 32) — vắng thì BE giữ SĐT đang có. Không đụng tới mã vận đơn.
 */
export const driverInputSchema = z.object({
  driverName: z
    .string()
    .trim()
    .min(1, MSG.driverNameRequiredShort)
    .max(L.driverNameMax, MSG.tooLong),
  driverPhone: optionalText(L.driverPhoneMax),
});

/** Đặt xe không thành trước khi bàn giao (BE `CancelLoadRequest`): bắt buộc nêu lý do. */
export const cancelBookingInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, MSG.cancelBookingReasonRequired)
    .max(L.cancelReasonMax, MSG.tooLong),
});

/**
 * Kết quả hãng báo lại (docs 09 §4.3, BR-02; BE `DeliveryOutcomeRequest`): giao thất bại phải có lý do,
 * lý do "Khác" phải có ghi chú.
 */
const deliveryOutcomeShape = z.object({
  outcome: z.enum(DELIVERY_OUTCOMES),
  failureReason: z.enum(ORDER_DELIVERY_FAILURE_REASONS).optional(),
  note: optionalText(L.noteMax),
  // Thời điểm giao (Instant ISO) — chỉ với "đã giao" (BE `DeliveryOutcomeRequest.deliveredAt`); vắng = lúc ghi nhận
  deliveredAt: z.string().optional(),
});
type DeliveryOutcomeBody = z.output<typeof deliveryOutcomeShape>;

export const deliveryOutcomeInputSchema = deliveryOutcomeShape
  .superRefine((value, ctx) => {
    if (value.outcome !== "DELIVERY_FAILED") return;
    if (!value.failureReason) {
      ctx.addIssue({ code: "custom", path: ["failureReason"], message: MSG.reasonRequired });
    } else if (value.failureReason === "OTHER" && !value.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: MSG.noteRequiredForOther });
    }
  })
  // BE chỉ lưu lý do / ghi chú của lần GIAO THẤT BẠI (`Shipment#recordFailed`) và thời điểm của lần ĐÃ GIAO
  // (`deliveredAt` với kết quả khác là 400); kết quả khác bỏ các trường không thuộc về nó
  .transform((value): DeliveryOutcomeBody =>
    value.outcome === "DELIVERY_FAILED"
      ? { ...value, deliveredAt: undefined }
      : {
          outcome: value.outcome,
          failureReason: undefined,
          note: undefined,
          deliveredAt: value.outcome === "DELIVERED" ? value.deliveredAt : undefined,
        },
  );
