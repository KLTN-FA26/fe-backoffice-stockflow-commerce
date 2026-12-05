/**
 * Biến thể và ảnh theo biến thể — hợp đồng BE PR #71:
 *  - `GET/POST/PUT /products/{id}/variants`, `/{variantId}/obsoletion`; xuất bản / ngừng xuất bản từng quy cách là
 *    `/{variantId}/publication | unpublication` (`CatalogManagementController`, docs 01 §5.1 chốt lại 2026-12-04)
 *  - `/products/{id}/variants/{variantId}/media` (tải lên multipart, xuất bản ảnh)
 * Biến thể là quy cách gốc của danh mục: BE #491 bỏ hồ sơ hàng tồn của nó (chỉ SKU riêng của khách đã được đặt mới
 * có hồ sơ, nên không còn `inventoryItemId`), BE #490 đưa cờ cho phép xoay thùng (`rotatable`) về đây.
 */

import { z } from "zod";

import { VARIANT_STATUSES, VARIANT_UNPUBLISHED_CAUSES } from "@/constants";

import { optionalSkuSchema, SKU_INPUT_PATTERN, skuSchema } from "@/lib/validation/sku";

/** Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): DRAFT → PUBLISHED ⇄ UNPUBLISHED, mọi trạng thái → OBSOLETE. */
export { VARIANT_STATUSES };
export type { VariantStatus, VariantUnpublishedCause } from "@/constants";

/** BE `VariantOptionResponse` — giá trị một trục (màu, cỡ…) mà biến thể mang. */
export const beVariantOptionSchema = z.object({
  attributeId: z.string(),
  attributeCode: z.string(),
  valueId: z.string(),
  valueCode: z.string(),
  label: z.string(),
});
export type VariantOption = z.infer<typeof beVariantOptionSchema>;

/** BE `VariantResponse`. */
export const beVariantSchema = z.object({
  variantId: z.string(),
  productId: z.string(),
  sku: z.string(),
  name: z.string(),
  status: z.enum(VARIANT_STATUSES),
  defaultVariant: z.boolean(),
  attributeSignature: z.string().nullish(),
  position: z.number().int(),
  obsoletedAt: z.string().nullish(),
  version: z.number().int(),
  /** Một phần tử cho mỗi trục của sản phẩm; rỗng với sản phẩm không có trục. */
  options: z.array(beVariantOptionSchema).default([]),
  /**
   * Mô tả riêng của biến thể: HTML của Tiptap đã được BE lọc (ADR-0013). `null` = chưa có — storefront dùng mô tả
   * của sản phẩm.
   */
  description: z.string().nullish(),
  /**
   * BE #490 (quyết định Q9): thùng của quy cách được xoay khi xếp xe / xếp ô kệ — áp cho mọi SKU riêng vẽ trên nó.
   * Trước nằm ở logistics của hồ sơ hàng tồn. Vắng (BE cũ) → true như mặc định của BE.
   */
  rotatable: z.boolean().default(true),
  /** Trang của quy cách trên cửa hàng (kltn-docs 13 BR-09); vắng với BE cũ. */
  slug: z.string().nullish(),
  /** Lần xuất bản gần nhất (docs 01 §5.1 chốt lại 2026-12-04); vắng = chưa từng xuất bản. */
  publishedAt: z.string().nullish(),
  /**
   * Vì sao quy cách đang UNPUBLISHED: `PRODUCT` = ngừng theo sản phẩm (xuất bản lại sản phẩm thì về lại),
   * `OWN` = ngừng riêng. `null` ở trạng thái khác (docs 01 §4.9, chốt lại 2026-12-04).
   */
  unpublishedCause: z.enum(VARIANT_UNPUBLISHED_CAUSES).nullish(),
});
export type Variant = z.infer<typeof beVariantSchema>;

/**
 * SKU riêng của khách (docs 01 §1 "SKU thành phẩm theo mẫu của khách", §4.8) — nhận diện qua chữ ký BE
 * `CustomerSkuService` (`OWNED-SKU:<sku>`); định nghĩa ở `lib/references/catalog-variants.ts` để màn giá chuẩn dùng
 * chung mà không import feature này.
 */
export {
  CUSTOMER_SKU_SIGNATURE_PREFIX,
  isCustomerOwnedSku,
} from "@/lib/references/catalog-variants";

/** Nhãn tuỳ chọn của biến thể ("Trắng / 12oz"); "—" với biến thể không có trục. */
export function variantOptionsLabel(variant: Pick<Variant, "options">): string {
  return variant.options.length > 0 ? variant.options.map((o) => o.label).join(" / ") : "—";
}

/**
 * Trục của sản phẩm (`GET /products/{id}/attributes`) — định nghĩa ở `axes-schemas.ts`; re-export để
 * các nơi chọn tuỳ chọn khi thêm biến thể giữ nguyên đường import.
 */
export type { ProductAxis, ProductAxisOption } from "./axes-schemas";

/** BE `GeneratedVariantsResponse` — biến thể vừa tạo và số tổ hợp đã có sẵn (bị bỏ qua). */
export const beGeneratedVariantsSchema = z.object({
  created: z.array(beVariantSchema),
  skipped: z.number().int().min(0),
});
export type GeneratedVariants = z.infer<typeof beGeneratedVariantsSchema>;

/** BE `MediaResponse` — bản gốc riêng tư, xem qua `download-url` có hạn. */
export const beMediaSchema = z.object({
  mediaId: z.string(),
  variantId: z.string(),
  kind: z.string(),
  url: z.string().nullish(),
  originalName: z.string().nullish(),
  contentType: z.string().nullish(),
  sizeBytes: z.number().nullish(),
  storedAt: z.string().nullish(),
  renditions: z
    .array(
      z.object({
        edge: z.number().int(),
        width: z.number().int(),
        height: z.number().int(),
        contentType: z.string(),
        sizeBytes: z.number(),
        /** BE: link có hạn xem bản hiển thị — chỉ có trong danh sách (null ở chỗ khác). */
        url: z.string().nullish(),
      }),
    )
    .default([]),
  altText: z.string().nullish(),
  sortOrder: z.number().int(),
  primary: z.boolean(),
  published: z.boolean(),
  publishedAt: z.string().nullish(),
  publishedBy: z.string().nullish(),
  uploadedBy: z.string().nullish(),
  /** Issue #286: họ tên khi cột lưu id, còn không thì username — thiếu thì không hiện người làm. */
  publishedByName: z.string().nullish(),
  uploadedByName: z.string().nullish(),
  uploadedAt: z.string().nullish(),
  version: z.number().int(),
});
export type VariantMedia = z.infer<typeof beMediaSchema>;

/** BE `ProductMediaService.MAX_IMAGES_PER_VARIANT` (docs 01 §3: tối đa 20 ảnh mỗi biến thể). */
export const MEDIA_PER_VARIANT_MAX = 20;

/** BE `ImageDownloadResponse`. */
export const beDownloadUrlSchema = z.object({ url: z.string(), expiresAt: z.string() });

/* ── Input ───────────────────────────────────────────────────────────── */

/** BE `VariantRequest.sku` — `@ValidSku`, mẫu duy nhất ở `lib/validation/sku.ts`. */
export const VARIANT_SKU_PATTERN = SKU_INPUT_PATTERN;

/**
 * BE `VariantRequest` (PR #115/#116): sản phẩm CÓ trục → bắt buộc đúng một giá trị mỗi trục
 * (`optionValueIds`), `sku` và `name` tuỳ chọn (BE sinh SKU theo quy tắc mã, tên theo tuỳ chọn).
 * Sản phẩm KHÔNG có trục → `sku` và `name` bắt buộc, không có tuỳ chọn. Số trục lấy từ
 * `GET /products/{id}/attributes`, nên schema dựng theo `axisCount`.
 */
export function variantInputSchemaFor(axisCount: number) {
  const hasAxes = axisCount > 0;
  return z.object({
    sku: hasAxes ? optionalSkuSchema() : skuSchema(),
    name: hasAxes
      ? z.string().trim().max(255, "Tên tối đa 255 ký tự")
      : z.string().trim().min(1, "Nhập tên biến thể").max(255, "Tên tối đa 255 ký tự"),
    optionValueIds: z
      .array(z.string().min(1))
      .length(
        axisCount,
        hasAxes ? "Chọn đủ giá trị cho mọi thuộc tính" : "Sản phẩm không có thuộc tính",
      ),
    /** BE `VariantRequest.rotatable` — vắng: giữ nguyên (biến thể mới: true). */
    rotatable: z.boolean().optional(),
  });
}
/** Sản phẩm không có trục (mặc định khi chưa biết). */
export const variantInputSchema = variantInputSchemaFor(0);
export type VariantInput = z.infer<typeof variantInputSchema>;

/** Tối đa ảnh một lần xuất bản (BE `PublishMediaRequest`). */
export const PUBLISH_MEDIA_MAX = 20;
