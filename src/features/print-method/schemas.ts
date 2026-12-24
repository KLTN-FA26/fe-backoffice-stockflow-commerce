/**
 * Cách in — BE nhánh feat/design-print-methods (`PrintMethodResponse`, `PrintMethodRequest`), FE-02 §B1. Jackson
 * `non_null` → trường null bị bỏ khỏi JSON → trường nullable dùng `omittedOrNull`. mm / pt là `BigDecimal` → số.
 */

import { z } from "zod";

import {
  INK_MODES,
  OVER_LIMIT_POLICIES,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_LIMITS as LIMITS,
  PRINT_METHOD_STATUSES,
  TAPERED_CUP_ARTWORKS,
  TONE_MODES,
} from "@/constants";

import { omittedOrNull } from "@/lib/validation/primitives";

/* ── DTO ─────────────────────────────────────────────────────────────── */

/** Một ô ma trận (cách in × loại sản phẩm in × kiểu vùng in) — chỉ đọc ở bước này; sửa ở BO-9. */
export const printCellDtoSchema = z.object({
  id: z.string(),
  printProductTypeId: z.string(),
  productTypeCode: z.string(),
  productTypeName: z.string(),
  shape: z.string(),
  printLayout: z.string(),
  maxColours: omittedOrNull(z.number().int()),
  effectiveMaxColours: z.number().int(),
  frameWidthMm: omittedOrNull(z.number()),
  frameHeightMm: omittedOrNull(z.number()),
  seamMode: omittedOrNull(z.string()),
  seamGapMm: omittedOrNull(z.number()),
  safeTopMm: omittedOrNull(z.number()),
  safeBottomMm: omittedOrNull(z.number()),
  safeSideMm: omittedOrNull(z.number()),
  bleedMm: omittedOrNull(z.number()),
  version: z.number().int(),
});

/** Mức đang dùng; số `null` = chưa đếm được → hiện "không rõ", không hiện 0 (FE-02 §B1). */
export const printUsageSchema = z.object({
  variants: z.number().int(),
  designs: omittedOrNull(z.number().int()),
  pendingReviews: omittedOrNull(z.number().int()),
  /** Số kho có xưởng khai cách in này. */
  warehouses: omittedOrNull(z.number().int()),
});

export const printMethodDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.enum(PRINT_METHOD_STATUSES),
  version: z.number().int(),
  inkMode: z.string(),
  maxColours: z.number().int(),
  whiteInk: z.boolean(),
  whiteCounts: z.boolean(),
  whiteUnderbase: z.boolean(),
  toneMode: z.string(),
  minLineMm: omittedOrNull(z.number()),
  minTextPt: omittedOrNull(z.number()),
  minReverseLineMm: omittedOrNull(z.number()),
  minReverseTextPt: omittedOrNull(z.number()),
  specialInks: z.boolean(),
  overLimitPolicy: z.string(),
  taperedCupArtwork: z.string(),
  customerNote: omittedOrNull(z.string()),
  sortOrder: z.number().int(),
  /** Cái; null = chưa khai. Chỉ để cảnh báo, không vào giá. */
  minOrderQuantity: omittedOrNull(z.number().int()),
  /** Ngày làm việc; null = chưa khai. */
  leadTimeDays: omittedOrNull(z.number().int()),
  cells: z
    .array(printCellDtoSchema)
    .nullish()
    .transform((cells) => cells ?? []),
  usage: omittedOrNull(printUsageSchema),
});
export const printMethodListSchema = z.array(printMethodDtoSchema);

/* ── Ma trận: loại sản phẩm in, xem trước tác động ─────────────────── */

/** `PrintProductTypeResponse` (FE-02 §B2) — hàng của ma trận. */
export const printProductTypeDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  shape: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  status: z.enum(PRINT_METHOD_STATUSES),
  version: z.number().int(),
  variantCount: z.number().int().nullish(),
  materials: z
    .array(z.string())
    .nullish()
    .transform((materials) => materials ?? []),
});
export const printProductTypeListSchema = z.array(printProductTypeDtoSchema);

/** `PrintMethodImpactResponse` — xem trước tác động, không ghi. `pendingReviews` null = chưa đếm được. */
export const printImpactDtoSchema = z.object({
  templatesLosing: z.number().int(),
  templatesChanging: z.number().int(),
  templatesGaining: z.number().int(),
  variantsLosing: z.number().int(),
  variantsChanging: z.number().int(),
  variantsGaining: z.number().int(),
  pendingReviews: z.number().int().nullish(),
});

/* ── Input (form) ────────────────────────────────────────────────────── */

const optionalWhole = (min: number, max?: number) =>
  z
    .string()
    .trim()
    .refine(
      (text) => {
        if (!text) return true;
        const value = Number(text);
        return Number.isInteger(value) && value >= min && (max == null || value <= max);
      },
      { message: max == null ? L.wholeFrom(min) : L.wholeBetween(min, max) },
    );
const optionalDecimal = z
  .string()
  .trim()
  .refine((text) => !text || LIMITS.decimalPattern.test(text), { message: L.decimal });

/**
 * Form đặc tả cách in (FE-02 §B1 `PrintMethodRequest`). Ô số để chuỗi (giữ đúng điều người dùng gõ); `toPrintMethodBody`
 * đổi sang số. `code` chỉ khi tạo. Số lượng tối thiểu / thời gian làm: trống khi sửa = gửi 0 (BE xoá), khi tạo = không gửi.
 */
export const printMethodFormSchema = z.object({
  code: z.string().trim(),
  name: z.string().trim().min(1, L.required).max(LIMITS.nameMax, L.tooLong(LIMITS.nameMax)),
  sortOrder: optionalWhole(0),
  customerNote: z.string().trim().max(LIMITS.customerNoteMax, L.tooLong(LIMITS.customerNoteMax)),
  inkMode: z.enum(INK_MODES),
  maxColours: z
    .string()
    .trim()
    .min(1, L.required)
    .pipe(optionalWhole(LIMITS.maxColours[0], LIMITS.maxColours[1])),
  whiteInk: z.boolean(),
  whiteCounts: z.boolean(),
  whiteUnderbase: z.boolean(),
  specialInks: z.boolean(),
  toneMode: z.enum(TONE_MODES),
  overLimitPolicy: z.enum(OVER_LIMIT_POLICIES),
  taperedCupArtwork: z.enum(TAPERED_CUP_ARTWORKS),
  minLineMm: optionalDecimal,
  minTextPt: optionalDecimal,
  minReverseLineMm: optionalDecimal,
  minReverseTextPt: optionalDecimal,
  minOrderQuantity: optionalWhole(1),
  leadTimeDays: optionalWhole(LIMITS.leadTimeDays[0], LIMITS.leadTimeDays[1]),
  note: z.string().trim().max(LIMITS.noteMax, L.tooLong(LIMITS.noteMax)),
});

/** Tạo: thêm luật cho `code` (BE: A-Z, 0-9, `_`; không đổi được). */
export const printMethodCreateFormSchema = printMethodFormSchema.extend({
  code: z.string().trim().regex(LIMITS.codePattern, L.codeInvalid),
});
