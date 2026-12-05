/**
 * Trang của một quy cách trên cửa hàng — BE `CatalogManagementController` (kltn-docs 13 BR-18, BR-09):
 *   GET/PUT /products/{id}/variants/{variantId}/ecommerce              slug + SEO, khoá lạc quan bằng `version`
 *   POST    /products/{id}/variants/{variantId}/publication|unpublication   xuất bản / ngừng xuất bản quy cách
 * Xuất bản quy cách là trạng thái của chính nó (docs 01 §5.1, chốt lại 2026-12-04, vòng đời mới) — không còn cờ
 * "đánh dấu lên sàn". Form sửa dùng lại `listingFormSchema` (slug được chuẩn hoá như slug sản phẩm).
 */
import { z } from "zod";

import { VARIANT_STATUSES, VARIANT_UNPUBLISHED_CAUSES } from "@/constants";

/** BE `VariantListingResponse`. */
export const beVariantListingSchema = z.object({
  productId: z.string(),
  variantId: z.string(),
  sku: z.string(),
  name: z.string(),
  status: z.enum(VARIANT_STATUSES),
  productStatus: z.string(),
  slug: z.string(),
  seoTitle: z.string().nullish(),
  seoDescription: z.string().nullish(),
  /** Quy cách đang PUBLISHED. */
  published: z.boolean(),
  publishedAt: z.string().nullish(),
  publishedBy: z.string().nullish(),
  /** Khách đang thấy: quy cách và sản phẩm cùng PUBLISHED. */
  onStorefront: z.boolean(),
  /** Đã từng lên sàn: đường dẫn không đổi được nữa (BR-09). */
  slugLocked: z.boolean(),
  version: z.number().int().min(0),
  /** `PRODUCT` | `OWN` khi UNPUBLISHED, vắng ở trạng thái khác. */
  unpublishedCause: z.enum(VARIANT_UNPUBLISHED_CAUSES).nullish(),
});
export type VariantListing = z.infer<typeof beVariantListingSchema>;
