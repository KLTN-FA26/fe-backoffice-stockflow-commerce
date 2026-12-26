/**
 * Form chất liệu in (`PrintMaterialRequest`, chốt 2026-12-20): `code`, `shape` chỉ khi tạo (BE bỏ qua khi sửa). Đổi
 * nền đòi lý do — BE kiểm lại (`PRINT_RULE_INVALID` ở `note`).
 */

import { z } from "zod";

import {
  PRINT_MATERIAL_PAGE_LABELS as M,
  PRINT_MATERIAL_TONES,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_LIMITS as LIMITS,
  PRINT_SHAPES,
} from "@/constants";
import { PRINT_CONFIG_LIMITS } from "@/constants/numbers";

/** BE `PrintMaterial`: mã tối đa 32 ký tự, lưu ý tối đa 300. */
const CODE_MAX = 32;
const CUSTOMER_NOTE_MAX = 300;

export const materialFormSchema = z.object({
  code: z.string().trim(),
  shape: z.enum(PRINT_SHAPES),
  name: z.string().trim().min(1, L.required).max(LIMITS.nameMax, L.tooLong(LIMITS.nameMax)),
  tone: z.enum(PRINT_MATERIAL_TONES),
  customerNote: z.string().trim().max(CUSTOMER_NOTE_MAX, L.tooLong(CUSTOMER_NOTE_MAX)),
  sortOrder: z
    .string()
    .trim()
    .refine((text) => !text || (Number.isInteger(Number(text)) && Number(text) >= 0), {
      message: L.wholeFrom(0),
    }),
  note: z.string().trim().max(LIMITS.noteMax, L.tooLong(LIMITS.noteMax)),
});
export const materialCreateFormSchema = materialFormSchema.extend({
  code: z
    .string()
    .trim()
    .max(CODE_MAX, L.tooLong(CODE_MAX))
    .regex(PRINT_CONFIG_LIMITS.materialCode, M.codeInvalid),
});

/** Sửa: đổi nền so với `storedTone` thì phải có lý do. */
export const materialEditFormSchema = (storedTone: string) =>
  materialFormSchema.refine((form) => form.tone === storedTone || form.note.length > 0, {
    path: ["note"],
    message: M.noteRequired,
  });

export type MaterialForm = z.input<typeof materialFormSchema>;
export type MaterialFormOutput = z.output<typeof materialFormSchema>;

export function toMaterialBody(
  form: MaterialFormOutput,
  stored: { version: number } | null,
): Record<string, unknown> {
  return {
    ...(stored ? { version: stored.version } : { code: form.code, shape: form.shape }),
    name: form.name,
    tone: form.tone,
    // Sửa: chuỗi rỗng xoá lưu ý; tạo: bỏ trống thì không gửi.
    ...(stored || form.customerNote ? { customerNote: form.customerNote } : {}),
    ...(form.sortOrder ? { sortOrder: Number(form.sortOrder) } : {}),
    ...(form.note ? { note: form.note } : {}),
  };
}
