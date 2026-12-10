/**
 * Store mock thương hiệu — hình dữ liệu đúng bảng `product.brands` (BE migration V20260928001000).
 * Route sản phẩm cũng đọc store này để thương hiệu vừa tạo trên màn quản lý dùng được ngay. Danh mục
 * đã bỏ (docs open-questions A12, BE V20270326000100).
 */

export interface MockBrand {
  brandId: string;
  code: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  active: boolean;
  version: number;
  createdAt: string;
}

const SEED_CREATED_AT = "2026-09-28T00:00:00.000Z";

/** ASSUMPTION: thương hiệu theo tên `brand` của sản phẩm trong mock-data (mock-data không có bảng thương hiệu). */
const SEED_BRANDS = [
  { brandId: "BRD-SFB", code: "SFB", name: "StockFlow Basics" },
  { brandId: "BRD-GILDAN", code: "GILDAN", name: "Gildan" },
];

let brands: MockBrand[] | null = null;

export function resetTaxonomyMockStore(): void {
  brands = null;
}

/** `Slugs.of`: in thường, mỗi chuỗi ký tự ngoài `[a-z0-9]` thành '-', bỏ '-' đầu / cuối. */
export const slugOf = (code: string) =>
  code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function brandStore(): MockBrand[] {
  brands ??= SEED_BRANDS.map((b) => ({
    ...b,
    slug: slugOf(b.code),
    logoUrl: null,
    active: true,
    version: 0,
    createdAt: SEED_CREATED_AT,
  }));
  return brands;
}

export const findMockBrand = (brandId: string) => brandStore().find((b) => b.brandId === brandId);
