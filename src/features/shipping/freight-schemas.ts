/**
 * Shipping — giá đặt xe của chuyến (QUYET-DINH VC-11, Q8/Q9; BE #569). Giá là giá đã thoả thuận do kho nhập, CHƯA VAT; chuyến
 * chỉ lưu giá, không còn ngân sách chuyến, ngưỡng hay duyệt vượt. DTO phản hồi không `.strict()` (BE thêm trường là
 * "additive"). Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { FREIGHT_FIELD_MESSAGES as MSG } from "@/constants/labels-freight";
import { FREIGHT_PRICE_MAX_DIGITS } from "@/constants/numbers";

/**
 * `LoadResponse` thêm giá đặt xe: giá đã thoả thuận chưa VAT (VND) và lúc ghi. Vắng khi chuyến chưa đặt xe hoặc đặt trước
 * khi giá được ghi.
 */
export const freightLoadFields = {
  bookedPrice: z.number().nullish(),
  bookedPriceAt: z.string().nullish(),
};

/** Giá VND nguyên, ≥ 0, tối đa 13 chữ số — BE `@DecimalMin("0") @Digits(integer = 13, fraction = 0)`. */
export const agreedPriceSchema = z
  .number()
  .int()
  .nonnegative()
  .refine((value) => String(value).length <= FREIGHT_PRICE_MAX_DIGITS, MSG.agreedPriceTooLarge);
