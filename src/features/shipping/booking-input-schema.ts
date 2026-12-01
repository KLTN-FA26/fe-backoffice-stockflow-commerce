/**
 * Shipping — form đặt xe (BE `BookingRequest`, docs 09 §4.2 bước 6; giá đặt xe VC-11), tách khỏi `input-schemas.ts`.
 * Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS as L } from "@/constants";
import { FREIGHT_FIELD_MESSAGES as FREIGHT_MSG } from "@/constants/labels-freight";
import { FREIGHT_PRICE_MAX_DIGITS } from "@/constants/numbers";

import { optionalText, PRINTABLE_ASCII } from "./input-schemas";

/** `yyyy-MM-ddTHH:mm` — dạng giờ hẹn mà `pickupInstant()` đổi sang Instant. */
const PICKUP_AT_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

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
