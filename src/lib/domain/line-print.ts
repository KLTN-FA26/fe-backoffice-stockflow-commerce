/**
 * Thông tin in của bản duyệt gắn trên một dòng (FE-02 §B9; BE `LinePrintResponse`, `CustomerSkuResponse.Print`). Dùng
 * chung cho báo giá, đơn, đơn sản xuất, SKU khách nên đặt ở `lib/domain` — feature không import chéo nhau.
 *
 * Chỉ để đọc: không vào giá, không chặn (chủ đề tài chốt 2026-12-13/14). `CustomerSkuPrint` chỉ có năm trường đầu — ba
 * trường sau vắng (Jackson `non_null`) nên cùng một schema đọc được cả hai. Cả khối null khi SKU không có thiết kế hoặc
 * thiết kế không có thông tin in.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

export const linePrintSchema = z.object({
  methodCode: z.string(),
  /** Tên hiện tại; là mã khi cách in đã rời danh mục. */
  methodName: z.string(),
  /** `ONE_SIDE` · `TWO_SIDES` · `FULL_WRAP` — đọc lỏng, kiểu mới hiện nguyên mã thay vì vỡ trang. */
  layout: z.string(),
  /** Loại model của mẫu in (`parametric-box`…): hộp gọi tên kiểu vùng in theo mặt. */
  modelKind: z.string().nullish(),
  /** Số màu / số bản Điều phối đã xác nhận lúc duyệt. */
  colourCount: z.number().int(),
  plateCount: z.number().int(),
  /** Cái; dòng đơn sản xuất là số của đơn vị (không có thì của cách in). null khi không khai. */
  minOrderQuantity: omittedOrNull(z.number().int()),
  /** Chỉ dòng đơn sản xuất (ngày làm việc). */
  leadTimeDays: omittedOrNull(z.number().int()),
  /** Số cái của dòng < tối thiểu — BE tính (thùng × cái/thùng); null khi không có tối thiểu. Cảnh báo, không chặn. */
  belowMinimum: omittedOrNull(z.boolean()),
});

/** Trường `print` của một dòng: vắng / null → null. */
export const linePrintField = omittedOrNull(linePrintSchema);

export type LinePrint = z.infer<typeof linePrintSchema>;
