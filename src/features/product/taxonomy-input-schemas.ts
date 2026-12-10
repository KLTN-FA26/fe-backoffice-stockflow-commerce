/**
 * Input thương hiệu — form gửi đi, nhắc lại luật của BE (`Create*Request`,
 * `Update*Request`, `ProductTaxonomyService`). BE vẫn re-check.
 */
import { z } from "zod";

import { TAXONOMY_LIMITS } from "@/constants/numbers";

/** Server trim + in hoa rồi mới kiểm mẫu → FE kiểm và gửi đúng giá trị đó. */
const normalizeCode = (v: string) => v.trim().toUpperCase();

/**
 * `@Pattern [A-Za-z0-9][A-Za-z0-9_-]{0,49}` + CHECK `ck_brands_code`
 * `^[A-Z0-9][A-Z0-9_-]{0,49}$`: server trim + in hoa rồi kiểm lại → FE kiểm trên đúng giá trị đó.
 * Bean Validation chạy trên chuỗi thô nên FE luôn gửi mã đã chuẩn hoá (không khoảng trắng thừa).
 */
export const TAXONOMY_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{0,49}$/;

export type TaxonomyFormMode = "create" | "edit";

const codeField = (mode: TaxonomyFormMode) =>
  mode === "create"
    ? z
        .string()
        .refine(
          (v) => TAXONOMY_CODE_PATTERN.test(normalizeCode(v)),
          "Mã gồm chữ, số, '_' hoặc '-', bắt đầu bằng chữ / số, tối đa 50 ký tự",
        )
    : // Mã bất biến (`updatable=false`) — không gửi khi sửa
      z.string();

const nameField = z
  .string()
  .trim()
  .min(1, "Nhập tên")
  .max(TAXONOMY_LIMITS.nameMax, `Tên tối đa ${TAXONOMY_LIMITS.nameMax} ký tự`);

// BE lưu URL ảnh dạng TEXT, không kiểm định dạng → FE chỉ trim
const urlField = z.string().trim();

export function makeBrandFormSchema(mode: TaxonomyFormMode) {
  return z.object({
    code: codeField(mode),
    name: nameField,
    logoUrl: urlField,
    active: z.boolean(),
  });
}
export type BrandFormValues = z.infer<ReturnType<typeof makeBrandFormSchema>>;

const optionalText = (v: string) => (v.trim() === "" ? undefined : v.trim());

/** `CreateBrandRequest`. */
export function toBrandCreateRequest(v: BrandFormValues) {
  return { code: normalizeCode(v.code), name: v.name.trim(), logoUrl: optionalText(v.logoUrl) };
}

/**
 * `UpdateBrandRequest` — PUT thay TOÀN BỘ (`BrandJpaEntity.setDetails`): luôn gửi đủ field, ô bỏ
 * trống thành null = xoá giá trị đang lưu. `active` bắt buộc (@NotNull) — ngưng dùng thay cho xoá.
 */
export function toBrandUpdateRequest(v: BrandFormValues) {
  return { name: v.name.trim(), logoUrl: optionalText(v.logoUrl), active: v.active };
}
