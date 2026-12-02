/**
 * Tham số vận chuyển (QUYET-DINH VC-13, VC-14; HOP-DONG-API §3.2 S1–S6; % dự phòng của ước tính báo giá + công tắc ghép đơn; ngưỡng duyệt vượt ngân sách đã bỏ — BE #569). DTO phản hồi không `.strict()`, trường null BE bỏ
 * khỏi JSON → `omittedOrNull`. Input `.strict()`, khớp đúng thân yêu cầu `PUT` của BE. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { FREIGHT_FIELD_MESSAGES as MSG } from "@/constants/labels-freight";
import {
  FREIGHT_NOTE_MAX,
  FREIGHT_PERCENT_DECIMALS,
  FREIGHT_PERCENT_MAX,
} from "@/constants/numbers";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

/** S1 `FreightBudgetSettingResponse`. */
export const budgetSettingSchema = z.object({
  contingencyPercent: z.number(),
  version: z.number().int(),
  updatedAt: omittedOrNull(z.string()),
  updatedByName: omittedOrNull(z.string()),
});

/** S3 — một lần đổi % dự phòng, mới nhất trước. */
export const budgetSettingChangeSchema = z.object({
  id: z.string(),
  changedAt: z.string(),
  changedById: omittedOrNull(z.string()),
  changedByName: omittedOrNull(z.string()),
  contingencyBefore: z.number(),
  contingencyAfter: z.number(),
  note: omittedOrNull(z.string()),
});
export const budgetSettingChangePageSchema = bePageSchema(budgetSettingChangeSchema);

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

const NUMERIC_TEXT = /^-?\d+([.,]\d+)?$/;
const PERCENT_DECIMALS_TEXT = new RegExp(`^-?\\d+([.,]\\d{1,${FREIGHT_PERCENT_DECIMALS}})?$`);

/**
 * Ô % của form (chữ) → số. VC-14 / §8 O-21: 0..100, tối đa 2 chữ số thập phân. Giữ nguyên chữ người dùng gõ (kể cả dấu
 * trừ) và báo lỗi dưới ô, không tự sửa rồi lưu.
 */
const percentText = z
  .string()
  .trim()
  .min(1, MSG.percentRequired)
  .refine((value) => value === "" || NUMERIC_TEXT.test(value), MSG.percentRequired)
  .refine(
    (value) =>
      !NUMERIC_TEXT.test(value) ||
      (Number(value.replace(",", ".")) >= 0 &&
        Number(value.replace(",", ".")) <= FREIGHT_PERCENT_MAX),
    MSG.percentRange,
  )
  .refine(
    (value) => !NUMERIC_TEXT.test(value) || PERCENT_DECIMALS_TEXT.test(value),
    MSG.percentDecimals,
  )
  .transform((value) => Number(value.replace(",", ".")));

/** Số có tối đa 2 chữ số thập phân — so sau khi làm tròn (0,29 × 100 = 28,999… trong dấu phẩy động). */
function hasAtMostPercentDecimals(value: number): boolean {
  const scaled = value * 10 ** FREIGHT_PERCENT_DECIMALS;
  return Math.abs(scaled - Math.round(scaled)) < Number.EPSILON * Math.max(1, Math.abs(scaled)) * 4;
}

const percentNumber = z
  .number()
  .min(0, MSG.percentRange)
  .max(FREIGHT_PERCENT_MAX, MSG.percentRange)
  .refine((value) => hasAtMostPercentDecimals(value), MSG.percentDecimals);

/** S2 `{version, contingencyPercent, note?}` — VC-14: chỉ Quản lý kinh doanh, có nhật ký. */
export const budgetSettingInputSchema = z
  .object({
    version: z.number().int().nonnegative(),
    contingencyPercent: percentNumber,
    note: optionalNote,
  })
  .strict();

/** Form sửa ngân sách vận chuyển: hai ô % dạng chữ + ghi chú. */
export const budgetSettingFormSchema = z
  .object({
    contingencyPercent: percentText,
    note: optionalNote,
  })
  .strict();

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
