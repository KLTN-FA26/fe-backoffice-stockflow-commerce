/**
 * Kho sản phẩm của mock, dùng chung cho các file route mock (sản phẩm, trục / biến thể, giá & tồn
 * kho). Chỉ file mock được import `mock-data` — kho này tải seed theo yêu cầu.
 */

import { findMockCategory } from "./mock-routes-taxonomy-store";

import type { Product } from "@/lib/mock-data";

/** Vòng đời sản phẩm của BE — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới). */
export type MockProductStatus = "Draft" | "Published" | "Unpublished" | "Discontinued";

/** `ProductResponse` của BE ngoài hình sản phẩm cũ của mock-data. */
export type MockProduct = Omit<Product, "status" | "approvedBy" | "approvedAt"> & {
  status: MockProductStatus;
  brandId?: string | null;
  /** Issue #286 — tên danh mục BE trả kèm, mock suy ra lúc trả (`withProductNames`), không lưu. */
  categoryName?: string;
  shortDescription?: string;
  /** BE `ProductResponse.version`: bản ghi seed bắt đầu từ 0, mỗi lần ghi tăng 1. */
  version?: number;
  publishedAt?: string;
  unpublishedAt?: string;
  unpublishReason?: string;
  discontinuedAt?: string;
  discontinueReason?: string;
};

/**
 * Lý do ngừng xuất bản của dòng seed cũ — như migration BE V20270314000100 điền cho dòng APPROVED / ACTIVE /
 * INACTIVE chuyển sang UNPUBLISHED (`ck_products_unpublished` đòi lý do).
 */
export const MIGRATED_UNPUBLISH_REASON = "Chuyển từ trạng thái cũ (đã duyệt, chưa xuất bản)";

/**
 * Seed mock-data giữ vòng đời cũ (không được sửa) — đổi sang vòng đời mới như migration BE V20270314000100:
 * Draft, Pending Approval → Draft; Approved, Active, Inactive → Unpublished (kèm mốc + lý do); Published,
 * Discontinued giữ nguyên.
 */
function migrateSeed(product: Product): MockProduct {
  const { status, approvedBy: _approvedBy, approvedAt, ...rest } = product;
  switch (status) {
    case "Draft":
    case "Pending Approval":
      return { ...rest, status: "Draft" };
    case "Approved":
    case "Active":
    case "Inactive":
      return {
        ...rest,
        status: "Unpublished",
        unpublishedAt: approvedAt ?? product.createdAt,
        unpublishReason: MIGRATED_UNPUBLISH_REASON,
      };
    case "Published":
      return { ...rest, status: "Published", publishedAt: approvedAt ?? product.createdAt };
    case "Discontinued":
      return { ...rest, status: "Discontinued" };
  }
}

export const createdProducts: MockProduct[] = [];
export const productOverrides = new Map<string, MockProduct>();
/** Sản phẩm bị xoá (`DELETE /products/{id}`) — kể cả bản ghi seed. */
const deletedProductIds = new Set<string>();

export async function allMockProducts(): Promise<MockProduct[]> {
  const { products } = await import("@/lib/mock-data");
  return [...products.map(migrateSeed), ...createdProducts]
    .filter((product) => !deletedProductIds.has(product.productId))
    .map((product) => productOverrides.get(product.productId) ?? product);
}

export async function findMockProduct(id: string): Promise<MockProduct | undefined> {
  return (await allMockProducts()).find((product) => product.productId === id);
}

export function saveMockProduct(product: MockProduct): void {
  productOverrides.set(product.productId, product);
}

export function deleteMockProduct(id: string): void {
  deletedProductIds.add(id);
  productOverrides.delete(id);
  const index = createdProducts.findIndex((product) => product.productId === id);
  if (index >= 0) createdProducts.splice(index, 1);
}

export function resetProductMockStore(): void {
  createdProducts.length = 0;
  productOverrides.clear();
  deletedProductIds.clear();
}

/** BE `Product.acceptsChanges`: mọi trạng thái trừ Ngừng kinh doanh (docs 01 §5.1, chốt lại 2026-12-04). */
export const mockProductAcceptsChanges = (product: MockProduct): boolean =>
  product.status !== "Discontinued";

/**
 * Bản trả về của `ProductResponse` trong mock: thêm tên danh mục (issue #286). Trường không suy được thì bỏ — như BE
 * bỏ trường null (`NON_NULL`).
 */
export async function withProductNames(product: MockProduct): Promise<MockProduct> {
  const category = product.categoryId ? await findMockCategory(product.categoryId) : undefined;
  return { ...product, ...(category ? { categoryName: category.name } : {}) };
}
