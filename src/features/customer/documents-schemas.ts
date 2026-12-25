/**
 * Báo giá của MỘT khách trên trang chi tiết khách (UI/UX bo-30) — chỉ các trường bảng cần, đọc từ `GET /quotes`
 * (`QuoteRowResponse`), danh sách đã có tham số `customerId`. Jackson non_null: trường null bị bỏ → `.nullish()`. Trạng
 * thái giữ là chuỗi: mã lạ hiện nguyên, không làm hỏng cả bảng.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

export const customerQuoteRowSchema = z.object({
  id: z.string(),
  quoteNumber: z.string(),
  status: z.string(),
  revision: z.number().int().default(1),
  validUntil: z.string().nullish(),
  createdAt: z.string(),
  /** VND có thuế (R5-2); null khi còn dòng chưa có giá. */
  total: z.number().nullish(),
  firstItemName: z.string().nullish(),
  convertedOrderId: z.string().nullish(),
  convertedOrderNumber: z.string().nullish(),
});

export const customerQuotePageSchema = bePageSchema(customerQuoteRowSchema);
