/**
 * Shipping — giá đặt xe của chuyến cũ (QUYET-DINH VC-11; BE #569): giá đã thoả thuận chưa VAT, chỉ còn đọc — XR-2 bỏ đặt xe
 * thuê ngoài nên không còn ô nhập giá. DTO phản hồi không `.strict()` (BE thêm trường là "additive").
 */

import { z } from "zod";

/**
 * `LoadResponse` thêm giá đặt xe: giá đã thoả thuận chưa VAT (VND) và lúc ghi. Vắng khi chuyến chưa đặt xe hoặc đặt trước
 * khi giá được ghi.
 */
export const freightLoadFields = {
  bookedPrice: z.number().nullish(),
  bookedPriceAt: z.string().nullish(),
};
