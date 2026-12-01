/**
 * Shipping — Input schemas (quét kiện, đặt xe, mã vận đơn, bàn giao, huỷ đặt xe, kết quả giao). Giới hạn độ dài theo
 * BE `LoadScanRequest` / `BookingRequest` / `WaybillRequest` / `HandoverRequest` / `CancelLoadRequest` /
 * `DeliveryOutcomeRequest`. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import {
  DELIVERY_OUTCOMES,
  UNLOAD_REASON_CODES,
  ORDER_DELIVERY_FAILURE_REASONS,
  SHIPPING_FIELD_MESSAGES as MSG,
  SHIPPING_LIMITS,
} from "@/constants";
import { FREIGHT_FIELD_MESSAGES as FREIGHT_MSG } from "@/constants/labels-freight";
import { FREIGHT_PRICE_MAX_DIGITS } from "@/constants/numbers";

/** Mã vạch kiện chỉ gồm ký tự ASCII in được, không khoảng trắng. */
const PRINTABLE_ASCII = /^[\x21-\x7E]+$/;
const L = SHIPPING_LIMITS;
/** `yyyy-MM-ddTHH:mm` — dạng giờ hẹn mà `pickupInstant()` đổi sang Instant. */
const PICKUP_AT_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Ô tuỳ chọn: cắt khoảng trắng, rỗng → `undefined` (BE bỏ qua field vắng, không nhận chuỗi rỗng). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, MSG.tooLong)
    .optional()
    .transform((value) => value || undefined);

/**
 * Mã kiện quét lên xe — BE so khớp không phân biệt hoa thường. Bộ gõ tiếng Việt đang bật có thể biến
 * ký tự máy quét gửi thành chữ có dấu → chặn sớm, báo rõ cách sửa thay vì để BE trả "không tìm thấy kiện".
 */
export const scanPackageInputSchema = z.object({
  packageCode: z
    .string()
    .trim()
    .min(1, MSG.scanRequired)
    .max(L.scanCodeMax, MSG.scanTooLong)
    .regex(PRINTABLE_ASCII, MSG.scanNotAscii)
    .transform((code) => code.toUpperCase()),
});

/**
 * Xác nhận bàn giao: biên bản giấy hai bên ký (docs 09 §4.1 bước 3) — hệ thống ghi người ký bên hãng
 * và xác nhận đã ký, không có chữ ký số. Biển số bắt buộc trừ khi chuyến đã ghi biển số lúc mở
 * (BE `DispatchLoad.handOver`).
 */
export function handoverInputSchema(plateRequired: boolean, driverRequired = false) {
  return z.object({
    // Owner decision WF4-DRIVER (12/11): tên tài xế bắt buộc TRƯỚC KHI KÝ khi chuyến chưa có (từ đặt xe / nhập tay / webhook
    // hãng). Không gửi trong thân bàn giao (BE `HandoverRequest` không có trường này): lưu qua `PUT loads/{id}/waybill`.
    driverName: driverRequired
      ? z.string().trim().min(1, MSG.driverNameRequired).max(L.driverNameMax, MSG.tooLong)
      : optionalText(L.driverNameMax),
    carrierRepresentative: z
      .string()
      .trim()
      .min(1, MSG.carrierRepresentativeRequired)
      .max(L.carrierRepresentativeMax, MSG.tooLong),
    vehiclePlate: plateRequired
      ? z.string().trim().min(1, MSG.vehiclePlateRequired).max(L.vehiclePlateMax, MSG.tooLong)
      : optionalText(L.vehiclePlateMax),
    driverPhone: optionalText(L.driverPhoneMax),
    signatureRef: optionalText(L.signatureRefMax),
    note: optionalText(L.noteMax),
    // 400 HANDOVER_NOT_SIGNED nếu không ký — chặn sớm ở form
    signed: z.literal(true, { message: MSG.signedRequired }),
  });
}

/** Mã vận đơn của hãng (BE `DispatchLoad.WAYBILL` `^[!-~]{1,64}$`): 1-64 ký tự in được, không khoảng trắng. */
const waybillNo = z
  .string()
  .trim()
  .min(1, MSG.waybillRequired)
  .max(L.waybillNoMax, MSG.waybillInvalid)
  .regex(PRINTABLE_ASCII, MSG.waybillInvalid);

/** Ô mã vận đơn tuỳ chọn (lúc đặt xe): rỗng → vắng; có thì phải đúng dạng. */
const optionalWaybillNo = z
  .string()
  .trim()
  .max(L.waybillNoMax, MSG.waybillInvalid)
  .refine((value) => value === "" || PRINTABLE_ASCII.test(value), MSG.waybillInvalid)
  .optional()
  .transform((value) => value || undefined);

/**
 * Ghi nhận đặt xe của một xe trong kế hoạch (BE `BookingRequest`, docs 09 §4.2 bước 6): hãng bắt buộc; biển số, tài xế
 * và mã vận đơn "nếu đã có" — có thể về sau (webhook, file, nhập tay) nhưng phải có mã vận đơn trước khi ký (BR-23).
 * Hãng tích hợp API đặt xe (BR-29) không nhập biển số / tài xế / mã vận đơn mà chỉ nhập giờ hẹn lấy hàng (`pickupAt`,
 * ô `datetime-local`; vắng = càng sớm càng tốt) và thứ tự điểm giao — xem `booking.ts`. Đặt lại khi còn
 * VEHICLE_BOOKED = thay thông tin cũ.
 *
 * VC-11 (HOP-DONG-API §3.4 F1, BREAKING): hãng không có API bắt buộc nhập giá đã thoả thuận, CHƯA VAT (§8 O-8), số VND
 * nguyên ≤ 13 chữ số; hãng API không gửi giá (BE tự lấy ước tính của loại xe đã xếp). `apiBooking` là cờ của form (hãng
 * đang chọn có đặt xe qua API không), không gửi BE.
 */
export const bookingInputSchema = z
  .object({
    carrierId: z.string().min(1, MSG.carrierRequired),
    vehiclePlate: optionalText(L.vehiclePlateMax),
    driverName: optionalText(L.driverNameMax),
    driverPhone: optionalText(L.driverPhoneMax),
    waybillNo: optionalWaybillNo,
    // Ô giờ hẹn gõ tay (`DateTimePicker`): chữ chưa thành `yyyy-MM-ddTHH:mm` (dở, 31/11, 25:00) báo lỗi ở ô thay vì
    // bị coi là "bỏ trống = càng sớm càng tốt" và gửi đi với một giờ người dùng không chọn.
    pickupAt: optionalText(L.pickupAtMax).refine((value) => !value || PICKUP_AT_SHAPE.test(value), {
      message: MSG.pickupAtInvalid,
    }),
    // Chuỗi chữ số của `MoneyInput`; rỗng → vắng
    agreedPrice: z
      .string()
      .max(FREIGHT_PRICE_MAX_DIGITS, FREIGHT_MSG.agreedPriceTooLarge)
      .optional()
      .transform((value) => (value ? Number(value) : undefined)),
    apiBooking: z.boolean(),
  })
  .strict()
  // VC-11: giá đặt của hãng không có API là giá Điều phối nhập — thiếu thì BE 400 VALIDATION_FAILED `agreedPrice`
  .superRefine((value, ctx) => {
    if (!value.apiBooking && value.agreedPrice === undefined)
      ctx.addIssue({
        code: "custom",
        path: ["agreedPrice"],
        message: FREIGHT_MSG.agreedPriceRequired,
      });
  });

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

/** Đặt xe không thành trước khi xếp hàng (BE `CancelLoadRequest`): bắt buộc nêu lý do. */
export const cancelBookingInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, MSG.cancelBookingReasonRequired)
    .max(L.cancelReasonMax, MSG.tooLong),
});

/**
 * Huỷ có kiểm soát một xe đang xếp hàng (BE `ControlledCancelRequest`, SCRUM-474 UNLOAD-DESIGN điểm 7): một trong bốn mã
 * lý do và ghi chú bắt buộc (≤ 500 ký tự).
 */
export const controlledCancelInputSchema = z.object({
  reasonCode: z.enum(UNLOAD_REASON_CODES, { error: MSG.controlledReasonCodeRequired }),
  note: z.string().trim().min(1, MSG.controlledNoteRequired).max(L.cancelReasonMax, MSG.tooLong),
});

/** Xác nhận dỡ kiện không quét (BE `UnloadOverrideRequest`): ghi chú tuỳ chọn, ≤ 500 ký tự. */
export const overrideUnloadInputSchema = z.object({
  note: optionalText(L.noteMax),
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
