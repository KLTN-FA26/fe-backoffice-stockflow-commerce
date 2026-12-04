/**
 * Shipping — form đặt xe (BE `BookingRequest`, docs 09 §4.2 bước 6; giá đặt xe VC-11; quyết định NC-1, 04/12/2026), tách khỏi
 * `input-schemas.ts`. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS as L } from "@/constants";
import { FREIGHT_FIELD_MESSAGES as FREIGHT_MSG } from "@/constants/labels-freight";
import { FREIGHT_PRICE_MAX_DIGITS } from "@/constants/numbers";

import { optionalText } from "./input-schemas";

/** Ô bắt buộc: cắt khoảng trắng, rỗng → báo `message`, quá dài → "Quá dài" (BE `@NotBlank @Size`). */
const requiredText = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, MSG.tooLong);

/**
 * Ghi nhận đặt xe của một xe trong kế hoạch (BE `BookingRequest`): kho đặt xe ngoài hệ thống rồi khai báo — KHÔNG chọn bên vận chuyển
 * (NC-1). Biển số, tên tài xế, SĐT tài xế và giá đã thoả thuận CHƯA VAT (VC-11, Q8: số VND nguyên ≥ 0, ≤ 13 chữ số) đều bắt
 * buộc; ghi chú tuỳ chọn. Mã vận đơn do hệ thống cấp lúc đặt xe (NC-2) nên không có ô nhập. Đặt lại khi còn VEHICLE_BOOKED =
 * thay thông tin cũ.
 */
export const bookingInputSchema = z
  .object({
    vehiclePlate: requiredText(L.vehiclePlateMax, MSG.vehiclePlateRequired),
    driverName: requiredText(L.driverNameMax, MSG.driverNameRequiredShort),
    driverPhone: requiredText(L.driverPhoneMax, MSG.driverPhoneRequired),
    note: optionalText(L.noteMax),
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
