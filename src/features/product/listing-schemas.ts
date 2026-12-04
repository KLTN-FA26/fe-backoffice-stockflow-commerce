/**
 * Đường dẫn (slug) và SEO của một trang trên cửa hàng — nay chỉ còn trang của **quy cách** (BE
 * `PUT /products/{id}/variants/{variantId}/ecommerce`, kltn-docs 13 BR-18; sản phẩm không còn slug/SEO riêng, chốt lại
 * 2026-12-02 Q2). Không có giá bán (kltn-docs 13 BR-04).
 */

import { z } from "zod";

/** `EditVariantListingRequest` (giới hạn như listing sản phẩm cũ): slug ≤ 300 (sau chuẩn hoá ≤ 255), SEO title ≤ 255, SEO description ≤ 5000. */
export const LISTING_LIMITS = {
  slug: 300,
  slugNormalized: 255,
  seoTitle: 255,
  seoDescription: 5000,
} as const;

/**
 * BE `Listing.normalizeSlug`: chữ thường, bỏ dấu (đ → d), mọi chuỗi không phải a-z0-9 thành một '-',
 * cắt '-' hai đầu. Slug sau chuẩn hoá phải khác rỗng và ≤ 255.
 */
export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const listingFormSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Nhập đường dẫn (slug)")
    .max(LISTING_LIMITS.slug, `Tối đa ${LISTING_LIMITS.slug} ký tự`)
    .refine((v) => normalizeSlug(v).length > 0, "Đường dẫn phải có chữ hoặc số")
    .refine(
      (v) => normalizeSlug(v).length <= LISTING_LIMITS.slugNormalized,
      `Sau chuẩn hoá tối đa ${LISTING_LIMITS.slugNormalized} ký tự`,
    ),
  seoTitle: z
    .string()
    .trim()
    .max(LISTING_LIMITS.seoTitle, `Tối đa ${LISTING_LIMITS.seoTitle} ký tự`),
  seoDescription: z
    .string()
    .trim()
    .max(LISTING_LIMITS.seoDescription, `Tối đa ${LISTING_LIMITS.seoDescription} ký tự`),
});
export type ListingFormValues = z.infer<typeof listingFormSchema>;
