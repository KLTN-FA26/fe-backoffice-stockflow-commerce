/**
 * Shipping — zod DTO lịch sử sửa tay kết quả giao kèm file bằng chứng (BE `DeliveryOutcomeCorrectionResponse`; docs 09 §4.3
 * bước 5, ✅ chốt lại 04/12/2026). BE bỏ null khỏi JSON nên trường tuỳ chọn khai `.nullish()`. Lần sửa trước 04/12/2026
 * có thể không có file.
 */

import { z } from "zod";

import { isoInstant } from "./schemas";

const beEvidenceFileSchema = z.object({
  fileId: z.string().min(1),
  fileName: z.string(),
  contentType: z.string().nullish(),
  sizeBytes: z.number().int().min(0),
  uploadedBy: z.string().nullish(),
  uploadedByName: z.string().nullish(),
  uploadedAt: isoInstant,
  /** `true`: sửa thành đã giao — file là biên bản giao nhận của lô (tải qua `…/pod-files/…`). */
  proofOfDelivery: z.boolean(),
});

export const beOutcomeCorrectionSchema = z.object({
  correctionId: z.string().min(1),
  fromStatus: z.string(),
  toStatus: z.string(),
  failureReason: z.string().nullish(),
  failureNote: z.string().nullish(),
  reason: z.string(),
  correctedBy: z.string().nullish(),
  correctedByName: z.string().nullish(),
  correctedAt: isoInstant,
  files: z.array(beEvidenceFileSchema),
});

export const beOutcomeCorrectionListSchema = z.array(beOutcomeCorrectionSchema);

export type OutcomeCorrection = z.infer<typeof beOutcomeCorrectionSchema>;
export type OutcomeEvidenceFile = z.infer<typeof beEvidenceFileSchema>;
