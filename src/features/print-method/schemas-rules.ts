/**
 * Tra quy cách và ngoại lệ theo quy cách — BE nhánh feat/design-print-methods (`EffectivePrintRulesResponse`,
 * `PrintOption`, `PrintVariantRuleRequest/Response`), FE-02 §B3, §B5. Jackson `non_null` → trường null bị bỏ.
 */

import { z } from "zod";

import {
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_LIMITS as LIMITS,
  PRINT_RULE_LIMITS,
  PRINT_RULES_LABELS as R,
} from "@/constants";

import { omittedOrNull } from "@/lib/validation/primitives";

const mm = omittedOrNull(z.number());

/** Một lựa chọn in (cặp cách in + kiểu vùng in) đã gộp cách in, ô ma trận, ngoại lệ. */
export const printOptionSchema = z.object({
  printMethodId: z.string(),
  methodCode: z.string(),
  methodName: z.string(),
  printLayout: z.string(),
  maxColours: z.number().int(),
  overLimitPolicy: z.string(),
  /** Mực, nét và chữ nhỏ nhất: của cách in, không bị ma trận hay ngoại lệ đổi. */
  customerNote: omittedOrNull(z.string()),
  inkMode: omittedOrNull(z.string()),
  toneMode: omittedOrNull(z.string()),
  whiteInk: omittedOrNull(z.boolean()),
  whiteCounts: omittedOrNull(z.boolean()),
  whiteUnderbase: omittedOrNull(z.boolean()),
  specialInks: omittedOrNull(z.boolean()),
  minLineMm: mm,
  minTextPt: mm,
  minReverseLineMm: mm,
  minReverseTextPt: mm,
  taperedCupArtwork: omittedOrNull(z.string()),
  frameWidthMm: mm,
  frameHeightMm: mm,
  seamMode: omittedOrNull(z.string()),
  seamGapMm: mm,
  safeTopMm: mm,
  safeBottomMm: mm,
  safeSideMm: mm,
  bleedMm: mm,
  /** Nguồn từng giá trị (khoá = tên trường): `METHOD` / `MATRIX` / `EXCEPTION`. */
  sources: z
    .record(z.string(), z.string())
    .nullish()
    .transform((sources) => sources ?? {}),
  minOrderQuantity: omittedOrNull(z.number().int()),
  leadTimeDays: omittedOrNull(z.number().int()),
});

export const effectiveRulesSchema = z.object({
  variantId: z.string(),
  sku: z.string(),
  variantName: omittedOrNull(z.string()),
  productId: omittedOrNull(z.string()),
  templates: z.array(
    z.object({
      templateId: z.string(),
      code: z.string(),
      name: z.string(),
      active: z.boolean(),
      shape: omittedOrNull(z.string()),
      material: omittedOrNull(z.string()),
      productTypeCode: omittedOrNull(z.string()),
      productTypeName: omittedOrNull(z.string()),
      typeSource: omittedOrNull(z.string()),
      typeProblem: omittedOrNull(z.string()),
      options: z
        .array(printOptionSchema)
        .nullish()
        .transform((options) => options ?? []),
      incomplete: z
        .array(
          z.object({
            methodCode: z.string(),
            printLayout: z.string(),
            field: omittedOrNull(z.string()),
            reason: omittedOrNull(z.string()),
            problem: z.string(),
          }),
        )
        .nullish()
        .transform((rows) => rows ?? []),
    }),
  ),
});

/** Ngoại lệ đã lưu; giá trị null = theo ô ma trận. */
export const variantRuleSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  printMethodId: z.string(),
  methodCode: z.string(),
  methodName: z.string(),
  printLayout: z.string(),
  allowed: z.boolean(),
  maxColours: omittedOrNull(z.number().int()),
  frameWidthMm: mm,
  frameHeightMm: mm,
  seamMode: omittedOrNull(z.string()),
  seamGapMm: mm,
  safeTopMm: mm,
  safeBottomMm: mm,
  safeSideMm: mm,
  bleedMm: mm,
  reason: z.string(),
  version: z.number().int(),
});
export const variantRuleListSchema = z.array(variantRuleSchema);

export const RULE_VALUE_FIELDS = [
  "maxColours",
  "frameWidthMm",
  "frameHeightMm",
  "seamGapMm",
  "safeTopMm",
  "safeBottomMm",
  "safeSideMm",
  "bleedMm",
] as const;

const decimalText = z
  .string()
  .trim()
  .refine((text) => !text || LIMITS.decimalPattern.test(text), { message: L.decimal });

/**
 * Form ngoại lệ (FE-02 §B3): lý do bắt buộc ≤ 200; `allowed=false` = tắt ô cho quy cách, khi đó không gửi giá trị nào
 * (BE từ chối). Ô trống = theo ma trận.
 */
export const variantRuleFormSchema = z.object({
  printMethodId: z.string().min(1, L.required),
  printLayout: z.string().min(1, L.required),
  allowed: z.boolean(),
  maxColours: z
    .string()
    .trim()
    .refine(
      (text) =>
        !text || (Number.isInteger(Number(text)) && Number(text) >= 1 && Number(text) <= 12),
      {
        message: L.wholeBetween(1, 12),
      },
    ),
  frameWidthMm: decimalText,
  frameHeightMm: decimalText,
  seamMode: z.string(),
  seamGapMm: decimalText,
  safeTopMm: decimalText,
  safeBottomMm: decimalText,
  safeSideMm: decimalText,
  bleedMm: decimalText,
  reason: z
    .string()
    .trim()
    .min(1, R.reasonRequired)
    .max(PRINT_RULE_LIMITS.reasonMax, L.tooLong(PRINT_RULE_LIMITS.reasonMax)),
  note: z.string().trim().max(LIMITS.noteMax, L.tooLong(LIMITS.noteMax)),
});
export type VariantRuleForm = z.input<typeof variantRuleFormSchema>;
export type VariantRuleFormOutput = z.output<typeof variantRuleFormSchema>;
