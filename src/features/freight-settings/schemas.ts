/**
 * Tham số vận chuyển (QUYET-DINH VC-13, VC-14; HOP-DONG-API §3.2 S4–S6: công tắc ghép đơn; % dự phòng S1–S3 đã bỏ cùng ngân sách xe của báo giá — quyết định 05/12). DTO phản hồi không `.strict()`, trường null BE bỏ
 * khỏi JSON → `omittedOrNull`. Input `.strict()`, khớp đúng thân yêu cầu `PUT` của BE. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { FREIGHT_FIELD_MESSAGES as MSG } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX } from "@/constants/numbers";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

/** S4 `ConsolidationSettingResponse`. */
export const consolidationSettingSchema = z.object({
  consolidationAllowed: z.boolean(),
  version: z.number().int(),
  updatedAt: omittedOrNull(z.string()),
  updatedByName: omittedOrNull(z.string()),
});

/** S6 — một lần bật / tắt công tắc ghép đơn. */
export const consolidationSettingChangeSchema = z.object({
  id: z.string(),
  changedAt: z.string(),
  changedById: omittedOrNull(z.string()),
  changedByName: omittedOrNull(z.string()),
  allowedBefore: z.boolean(),
  allowedAfter: z.boolean(),
  note: omittedOrNull(z.string()),
});
export const consolidationSettingChangePageSchema = bePageSchema(consolidationSettingChangeSchema);

/* ── Input ─────────────────────────────────────────────────────────────── */

/** Ghi chú tuỳ chọn ≤ 500 ký tự (VC-13 nhật ký thay đổi); rỗng → vắng (BE từ chối chuỗi trắng). */
const optionalNote = z
  .string()
  .trim()
  .max(FREIGHT_NOTE_MAX, MSG.noteTooLong)
  .optional()
  .transform((value) => value || undefined);

/**
 * S5 `{version, consolidationAllowed, note?}` — VC-13: Admin bật / tắt, áp cho kế hoạch lập mới (kế hoạch đã lập giữ ảnh
 * chụp của nó).
 */
export const consolidationSettingInputSchema = z
  .object({
    version: z.number().int().nonnegative(),
    consolidationAllowed: z.boolean(),
    note: optionalNote,
  })
  .strict();

/** Form của hộp xác nhận bật / tắt: chỉ ghi chú; giá trị mới là đảo của giá trị đang có. */
export const consolidationSettingFormSchema = consolidationSettingInputSchema.pick({ note: true });
