/**
 * Trang của một quy cách trên cửa hàng — BE `CatalogManagementController` (kltn-docs 13 BR-18, BR-19; chốt lại
 * 2026-12-02, Q13–Q17):
 *   GET/PUT /products/{id}/variants/{variantId}/ecommerce              slug + SEO, khoá lạc quan bằng `version`
 *   POST    /products/{id}/variants/{variantId}/publication|unpublication   đánh dấu lên sàn / gỡ khỏi sàn
 * Form sửa dùng lại `listingFormSchema` (slug được chuẩn hoá như slug sản phẩm).
 */
import { z } from "zod";

import { beProductStatusValues } from "./schemas";
import { VARIANT_STATUSES } from "./variant-schemas";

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
  /** Đã đánh dấu lên sàn. */
  published: z.boolean(),
  publishedAt: z.string().nullish(),
  publishedBy: z.string().nullish(),
  /** Khách đang thấy: sản phẩm `PUBLISHED`, quy cách `ACTIVE` và đã đánh dấu. */
  onStorefront: z.boolean(),
  /** Đã từng lên sàn: đường dẫn không đổi được nữa (BR-09). */
  slugLocked: z.boolean(),
  version: z.number().int().min(0),
});
export type VariantListing = z.infer<typeof beVariantListingSchema>;

/** Nhãn trạng thái lên sàn (13 BR-19): đánh dấu chỉ có tác dụng khi sản phẩm đã xuất bản. */
export type VariantShelfState = "off" | "waiting" | "on";

export function shelfStateOf(
  listing: Pick<VariantListing, "published" | "onStorefront">,
): VariantShelfState {
  if (listing.onStorefront) return "on";
  return listing.published ? "waiting" : "off";
}

const PUBLISHED_PRODUCT: (typeof beProductStatusValues)[number] = "PUBLISHED";

/**
 * Đánh dấu quy cách lên sàn được khi sản phẩm đã xuất bản (kltn-docs 13 BR-19, chốt lại 2026-12-04: sản phẩm lên
 * trước, quy cách sau; gỡ sản phẩm thì quy cách bị gỡ dấu theo). UI-only — backend phải re-check
 * (PRODUCT_NOT_PUBLISHED).
 */
export function mayMarkVariant(listing: Pick<VariantListing, "productStatus">): boolean {
  return listing.productStatus === PUBLISHED_PRODUCT;
}
