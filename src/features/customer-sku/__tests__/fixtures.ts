/** Một SKU khách như BE `CustomerSkuListItemResponse` trả, và quyền của bốn vai theo seed của BE. */
export const SKU_ID = "90b49fe8-3d63-57f8-096e-0c7b820080d6";
export const OTHER_ID = "6b246983-0f50-b205-73c2-6811f46f10cb";
export const CUSTOMER_ID = "0b7d3c1e-0000-4000-8000-0000000000c1";
export const PRODUCT_ID = "32c25816-da24-fb3a-d680-c66c93570274";
export const SOURCE_ID = "4a54c087-33d5-abeb-8c41-b103d6a7311c";
export const SNAPSHOT_ID = "f8b7c098-cfb5-81f1-5cdb-a50a646a02a4";

export const skuItem = (over: Record<string, unknown> = {}) => ({
  id: SKU_ID,
  productId: PRODUCT_ID,
  sku: "LY-12OZ-XANH",
  name: "Ly 12 oz logo xanh",
  ownerCustomerId: CUSTOMER_ID,
  ownerCustomerName: "Khách hàng demo",
  ownerCustomerCode: "0312345678",
  designSnapshotId: SNAPSHOT_ID,
  sourceVariantId: SOURCE_ID,
  sourceSku: "LY-12OZ",
  status: "ACTIVE",
  unitsPerCarton: 1000,
  taxClass: "STANDARD",
  taxRate: 8,
  createdAt: "2026-12-20T18:30:00Z",
  obsoletedAt: null,
  productCode: "LY-GIAY",
  productName: "Ly giấy 2 lớp",
  productStatus: "PUBLISHED",
  sourceStatus: "PUBLISHED",
  ...over,
});

export const skuPage = (items: unknown[], over: Record<string, unknown> = {}) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
  ...over,
});

const READ = "product-variants:READ";
export const ROLES = {
  /** Đọc được khách và sản phẩm nhưng không đổi trạng thái (docs 01 §2). */
  sale: [
    READ,
    "customer-customers:VIEW_PAGE",
    "customer-customers:READ",
    "product-products:VIEW_PAGE",
  ],
  salesManager: [
    READ,
    "product-variants:UPDATE",
    "product-variants:APPROVE",
    "customer-customers:VIEW_PAGE",
    "customer-customers:READ",
    "product-products:VIEW_PAGE",
  ],
  /** Đọc SKU nhưng không mở được khách và sản phẩm. */
  coordinator: [READ],
} as const;
