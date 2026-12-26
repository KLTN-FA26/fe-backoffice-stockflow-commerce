/**
 * Cột phụ "Sale liên hệ gần nhất" của danh sách khách (audit bo-29, BE PR #497) — đọc MỘT lần cho cả trang, cạnh
 * `GET /customers`: `GET /orders/sales-contacts?customerIds=…` (`customer-customers:READ`), người đã gửi báo giá / hợp đồng
 * gần nhất của khách. KHÔNG phải "Sale phụ trách" — người phụ trách lưu trên chính dòng khách (`salesOwner*`,
 * sales-owner); cột này giữ riêng, ẩn được (D9: đổi tên "Liên hệ gần nhất"). Cột hạn mức / dư nợ:
 * `lib/references/credit-positions`.
 */

import { z } from "zod";

/** BE `SalesContactResponse`. `source` đọc lỏng (QUOTE | CONTRACT, có thể thêm loại sau). */
export const salesContactDtoSchema = z.object({
  customerId: z.string(),
  salesUserId: z.string().nullish(),
  salesName: z.string().nullish(),
  /** false = tài khoản đã khoá / vô hiệu: người đó không còn làm. */
  salesActive: z.boolean(),
  source: z.string(),
  documentNumber: z.string().nullish(),
  at: z.string().nullish(),
});
