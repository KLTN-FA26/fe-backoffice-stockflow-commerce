/**
 * Danh sách biến thể của mọi sản phẩm — BE `GET /api/v1/variants` (`VariantCatalogueController`, plan 2026-12-02
 * §5.2.1). Một dòng là một biến thể kèm thông tin sản phẩm chứa nó; tuỳ chọn trục không có (tên biến thể đã đọc ra).
 */
import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import { VARIANT_STATUSES } from "./variant-schemas";

/** BE `VariantListItemResponse`. Trường sản phẩm vắng chỉ khi sản phẩm bị xoá giữa hai lần đọc. */
export const beVariantListItemSchema = z.object({
  variantId: z.string(),
  sku: z.string(),
  name: z.string(),
  status: z.enum(VARIANT_STATUSES),
  defaultVariant: z.boolean(),
  createdAt: z.string().nullish(),
  lastModifiedAt: z.string().nullish(),
  productId: z.string(),
  productCode: z.string().nullish(),
  productName: z.string().nullish(),
  productStatus: z.string().nullish(),
  productKind: z.string().nullish(),
  brandName: z.string().nullish(),
  categoryName: z.string().nullish(),
});
export type VariantListItem = z.infer<typeof beVariantListItemSchema>;

export const beVariantListPageSchema = bePageSchema(beVariantListItemSchema);
export type VariantListPage = z.infer<typeof beVariantListPageSchema>;

/** Cột BE cho phép sắp xếp (`VariantListingService.SORT`). */
export const VARIANT_LIST_SORTS = ["sku", "name", "status", "createdAt", "lastModifiedAt"] as const;

export interface VariantListParams {
  /** 0-based như BE. */
  page: number;
  size: number;
  /** Tìm chính: SKU, tên biến thể, tên / mã sản phẩm. */
  q?: string;
  /** Lọc riêng cột SKU. */
  sku?: string;
  productId?: string;
  status?: readonly (typeof VARIANT_STATUSES)[number][];
  categoryId?: string;
  /** `cột,asc|desc` như BE `SortWhitelist` (vd `sku,desc`) — chỉ các cột trong `VARIANT_LIST_SORTS`. */
  sort?: string;
}
