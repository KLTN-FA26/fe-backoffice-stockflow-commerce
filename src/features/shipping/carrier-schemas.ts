/**
 * Shipping — input schema form hãng vận chuyển (BE `CarrierRequest`, docs 09 §4.1: mã, tên, người liên hệ, điện thoại,
 * trạng thái; không còn kiểu kết nối — mọi hãng là hãng ghi tay, BE #569). Giới hạn độ dài và luật theo BE
 * (`CarrierService`); Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { CARRIER_STATUSES, SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS } from "@/constants";

import { optionalText } from "./input-schemas";

const L = SHIPPING_LIMITS;

/** BE `CarrierRequest.code`: 2-32 ký tự chữ / số / `-` / `_`, bắt đầu bằng chữ hoặc số. */
const CARRIER_CODE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/;

/** Khai báo / sửa hãng (BE `CarrierRequest`, docs 09 §4.1): mã 2-32 ký tự, tên bắt buộc, liên hệ tuỳ chọn, trạng thái. */
export const carrierInputSchema = z.object({
  code: z.string().trim().regex(CARRIER_CODE, MSG.carrierCodeInvalid),
  name: z.string().trim().min(1, MSG.carrierNameRequired).max(L.carrierNameMax, MSG.tooLong),
  contactName: optionalText(L.carrierContactNameMax),
  contactPhone: optionalText(L.carrierContactPhoneMax),
  status: z.enum(CARRIER_STATUSES),
});
