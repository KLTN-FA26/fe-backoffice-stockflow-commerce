/**
 * Shipping — zod DTO lịch sử Quản lý kho sửa kết quả giao (hợp đồng P6 §Đọc: `ShipmentResponse.corrections[]`, mới nhất trước;
 * docs 09 §4.3 bước 10). Mỗi lần: trước → sau, số thùng nhận trước / sau, có sửa từng thùng không, lý do, người, lúc, file.
 * BE bỏ null khỏi JSON → trường tuỳ chọn `.nullish()`; trạng thái giữ chuỗi thô (nhãn tra bảng, mã lạ hiện nguyên mã).
 */

import { z } from "zod";

import { beDeliveryFileSchema } from "./delivery-record-schemas";
import { count, isoInstant } from "./schema-primitives";

export const beOutcomeCorrectionSchema = z.object({
  correctionId: z.string().min(1),
  fromStatus: z.string(),
  toStatus: z.string(),
  receivedBefore: count,
  receivedAfter: count,
  cartonOutcomesChanged: z.boolean(),
  reason: z.string(),
  failureReason: z.string().nullish(),
  correctedAt: isoInstant,
  correctedByName: z.string().nullish(),
  files: z.array(beDeliveryFileSchema).default([]),
});

/** Trải vào `beShipmentSchema`: BE cũ chưa trả → `[]`. */
export const outcomeCorrectionFields = {
  corrections: z
    .array(beOutcomeCorrectionSchema)
    .nullish()
    .transform((rows) => rows ?? []),
};
