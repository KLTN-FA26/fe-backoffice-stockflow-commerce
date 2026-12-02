/**
 * Shipping — form đặt xe (BE `BookingRequest`, docs 09 §4.2 bước 6; giá đặt xe VC-11), tách khỏi `input-schemas.ts`.
 * Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS as L } from "@/constants";
import { FREIGHT_FIELD_MESSAGES as FREIGHT_MSG } from "@/constants/labels-freight";
import { FREIGHT_PRICE_MAX_DIGITS } from "@/constants/numbers";

import { optionalText, PRINTABLE_ASCII } from "./input-schemas";

/** Ô mã vận đơn tuỳ chọn (lúc đặt xe): rỗng → vắng; có thì phải đúng dạng. */
const optionalWaybillNo = z
  .string()
  .trim()
  .max(L.waybillNoMax, MSG.waybillInvalid)
  .refine((value) => value === "" || PRINTABLE_ASCII.test(value), MSG.waybillInvalid)
  .optional()
  .transform((value) => value || undefined);

/**
 * Ghi nhận đặt xe của một xe trong kế hoạch (BE `BookingRequest`, docs 09 §4.2 bước 6): kho đặt xe ngoài hệ thống rồi
 * khai báo tay. Hãng bắt buộc; giá đã thoả thuận CHƯA VAT bắt buộc (VC-11, Q8: số VND nguyên ≥ 0, ≤ 13 chữ số); biển số,
 * tài xế và mã vận đơn "nếu đã có" — có thể bổ sung sau (nhập tay, file) nhưng phải có mã vận đơn trước khi ký (BR-23).
 * Đặt lại khi còn VEHICLE_BOOKED = thay thông tin cũ.
 */
export const bookingInputSchema = z
  .object({
    carrierId: z.string().min(1, MSG.carrierRequired),
    vehiclePlate: optionalText(L.vehiclePlateMax),
    driverName: optionalText(L.driverNameMax),
    driverPhone: optionalText(L.driverPhoneMax),
    waybillNo: optionalWaybillNo,
    // Chuỗi chữ số của `MoneyInput`; rỗng → vắng → báo bắt buộc bên dưới
    agreedPrice: z
      .string()
      .max(FREIGHT_PRICE_MAX_DIGITS, FREIGHT_MSG.agreedPriceTooLarge)
      .optional()
      .transform((value) => (value ? Number(value) : undefined)),
  })
  .strict()
  // VC-11 / Q8: giá đặt xe là giá kho nhập — thiếu thì BE 400 VALIDATION_FAILED `agreedPrice`
  .superRefine((value, ctx) => {
    if (value.agreedPrice === undefined)
      ctx.addIssue({
        code: "custom",
        path: ["agreedPrice"],
        message: FREIGHT_MSG.agreedPriceRequired,
      });
  });
