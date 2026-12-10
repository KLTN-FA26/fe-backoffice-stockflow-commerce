/**
 * Thương hiệu — DTO đúng `BrandResponse` của BE (`ProductTaxonomyController`). BE bỏ field null
 * khỏi JSON (`non_null`) nên field tuỳ chọn là `.nullish()`. Bản đầy đủ cho màn quản lý (có logo,
 * `version`); dropdown form sản phẩm dùng bản rút gọn trong `schemas.ts`.
 */
import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

/** `BrandResponse`. */
export const beBrandSchema = z.object({
  brandId: z.string(),
  code: z.string(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullish(),
  active: z.boolean(),
  // Có trong response nhưng PUT không nhận version (BE không khoá lạc quan ở form này)
  version: z.number().int().optional(),
});

export const beBrandPageSchema = bePageSchema(beBrandSchema);

export type Brand = z.infer<typeof beBrandSchema>;
export type BrandPage = z.infer<typeof beBrandPageSchema>;
