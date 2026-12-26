/**
 * Loại sản phẩm in và gán tay quy cách — BE nhánh feat/design-print-methods (`PrintProductTypeController`), FE-02 §B2.
 * Danh sách loại dùng `printProductTypeDtoSchema` (schemas.ts, cùng hàng của ma trận).
 */

import { z } from "zod";

import { PRINT_METHOD_LABELS as L, PRINT_METHOD_LIMITS as LIMITS, PRINT_SHAPES } from "@/constants";

import { omittedOrNull } from "@/lib/validation/primitives";

/** Mẫu không thuộc loại ACTIVE nào (`UnmatchedPrintTemplateResponse`). */
export const unmatchedTemplateSchema = z.object({
  templateId: z.string(),
  code: z.string(),
  name: z.string(),
  active: z.boolean(),
  variantId: z.string(),
  sku: z.string(),
  variantName: omittedOrNull(z.string()),
  productId: z.string(),
  shape: omittedOrNull(z.string()),
  material: omittedOrNull(z.string()),
  problem: z.string(),
  manualTypeId: omittedOrNull(z.string()),
  manualTypeCode: omittedOrNull(z.string()),
  optionCount: z.number().int(),
});
export const unmatchedListSchema = z.array(unmatchedTemplateSchema);

/** Quy cách thuộc một loại (`PrintTypeMemberResponse`). */
export const typeMemberSchema = z.object({
  variantId: z.string(),
  sku: z.string(),
  variantName: omittedOrNull(z.string()),
  productId: z.string(),
  source: z.string(),
  templates: z
    .array(
      z.object({ templateId: z.string(), code: z.string(), name: z.string(), active: z.boolean() }),
    )
    .nullish()
    .transform((templates) => templates ?? []),
});
export const typeMemberListSchema = z.array(typeMemberSchema);

/** Gán tay của một quy cách (`PrintVariantTypeResponse`); `GET` trả `data = null` khi theo tự khớp. */
export const variantTypeSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  sku: z.string(),
  printProductTypeId: z.string(),
  productTypeCode: z.string(),
  productTypeName: z.string(),
  productTypeStatus: z.string(),
  version: z.number().int(),
});

/** Form loại sản phẩm in (`PrintProductTypeRequest`): `code`, `shape` chỉ khi tạo; BE bỏ qua khi sửa. */
export const productTypeFormSchema = z.object({
  code: z.string().trim(),
  shape: z.enum(PRINT_SHAPES),
  name: z.string().trim().min(1, L.required).max(LIMITS.nameMax, L.tooLong(LIMITS.nameMax)),
  sortOrder: z
    .string()
    .trim()
    .refine((text) => !text || (Number.isInteger(Number(text)) && Number(text) >= 0), {
      message: L.wholeFrom(0),
    }),
  materials: z.array(z.string()),
  note: z.string().trim().max(LIMITS.noteMax, L.tooLong(LIMITS.noteMax)),
});
export const productTypeCreateFormSchema = productTypeFormSchema.extend({
  code: z.string().trim().regex(LIMITS.codePattern, L.codeInvalid),
});
export type ProductTypeForm = z.input<typeof productTypeFormSchema>;
export type ProductTypeFormOutput = z.output<typeof productTypeFormSchema>;

export function toProductTypeBody(
  form: ProductTypeFormOutput,
  stored: { version: number } | null,
): Record<string, unknown> {
  return {
    ...(stored ? { version: stored.version } : { code: form.code, shape: form.shape }),
    name: form.name,
    ...(form.sortOrder ? { sortOrder: Number(form.sortOrder) } : {}),
    materials: form.materials,
    ...(form.note ? { note: form.note } : {}),
  };
}
