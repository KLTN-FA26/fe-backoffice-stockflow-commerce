/**
 * Duyệt giá xe vượt ngân sách chuyến (QUYET-DINH VC-12; HOP-DONG-API §3.4 F6, F7, F9, F10). DTO
 * `FreightOverrunReviewResponse` dùng chung với hộp đặt xe nên nằm ở `lib/domain/freight`; phản hồi không `.strict()`.
 * Input `.strict()`, khớp đúng thân yêu cầu của BE. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { FREIGHT_FIELD_MESSAGES as MSG } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX } from "@/constants/numbers";

import { bePageSchema } from "@/lib/api/page-schema";
import { freightOverrunReviewSchema } from "@/lib/domain/freight";

export { freightOverrunReviewSchema };

export const freightOverrunReviewPageSchema = bePageSchema(freightOverrunReviewSchema);

/** Ghi chú tuỳ chọn: cắt khoảng trắng, rỗng → vắng (BE `ck_freight_overrun_review_decision_note`: không để chuỗi trắng). */
const optionalNote = z
  .string()
  .trim()
  .max(FREIGHT_NOTE_MAX, MSG.noteTooLong)
  .optional()
  .transform((value) => value || undefined);

/** F6 `{version, note?}` — VC-12: một cấp duyệt duy nhất (Quản lý kinh doanh), ghi chú không bắt buộc. */
export const freightOverrunApproveInputSchema = z
  .object({
    version: z.number().int().nonnegative(),
    note: optionalNote,
  })
  .strict();

/**
 * F7 `{version, reason: 1..500}` — VC-12: từ chối phải nêu lý do, người gửi nhận được (BE
 * `ck_freight_overrun_review_rejected`).
 */
export const freightOverrunRejectInputSchema = z
  .object({
    version: z.number().int().nonnegative(),
    reason: z
      .string()
      .trim()
      .min(1, MSG.rejectReasonRequired)
      .max(FREIGHT_NOTE_MAX, MSG.noteTooLong),
  })
  .strict();

/** Ô người dùng gõ trong hai hộp quyết định; `version` lấy từ yêu cầu đang xem. */
export const freightOverrunApproveFormSchema = freightOverrunApproveInputSchema.pick({
  note: true,
});
export const freightOverrunRejectFormSchema = freightOverrunRejectInputSchema.pick({
  reason: true,
});
