/**
 * SKU riêng của khách (docs 01 §1, §4.8, §5.1): trạng thái BE `CustomerSkuStatus` và chữ dùng chung ở trang quy cách,
 * trang khách hàng và trang SKU khách. Không import gì từ phần còn lại của `src/`.
 */

export const CUSTOMER_SKU_STATUSES = ["ACTIVE", "BLOCKED", "OBSOLETE"] as const;
export type CustomerSkuStatus = (typeof CUSTOMER_SKU_STATUSES)[number];

export const CUSTOMER_SKU_LABELS = {
  title: "SKU khách",
  colSku: "SKU",
  colStatus: "Trạng thái",
  colCustomer: "Khách hàng",
  customer: "Khách hàng",
  searchSku: "Tìm theo mã, tên SKU…",
  searchCustomer: "Tìm theo tên, mã khách…",
  searchStatus: "Tìm trạng thái…",
  noStatus: "Không có trạng thái",
  noResults: "Không tìm thấy kết quả",
  clearFilters: "Bỏ bộ lọc",
  // Docs 01 §4.8 (chốt lại 2026-12-05): Điều phối nhập mã khi duyệt, hệ thống không tự sinh
  empty: "Chưa có SKU khách",
  emptyOnVariant:
    "SKU khách có khi thiết kế vẽ trên quy cách này được duyệt; Điều phối nhập mã lúc duyệt.",
  viewList: "Xem các SKU này",
  loadError: "Không tải được SKU khách.",
  loadedPart: (shown: number, total: number) =>
    `Đang xem ${shown} / ${total} SKU; lọc và sắp xếp chỉ áp cho phần đã tải.`,
  // Docs 01 §5.1 (chốt lại 2026-12-04): SKU ACTIVE nhưng cha chưa xuất bản thì không bán được
  unsellableProduct: "Không bán được: sản phẩm chưa xuất bản",
  unsellableVariant: "Không bán được: quy cách gốc chưa xuất bản",
} as const;

/** SKU trên một biến thể tải một lần rồi lọc và phân trang ở FE (BE `Pages.MAX_PAGE_SIZE`). */
export const VARIANT_CUSTOMER_SKUS_MAX = 200;

/** Khoá URL của danh sách SKU khách — riêng của trang để không đụng lọc của trang khác khi chuyển qua lại. */
export const CUSTOMER_SKU_LIST_PARAMS = {
  q: "kQ",
  sku: "kSku",
  name: "kName",
  customerId: "kCustomer",
  productId: "kProductId",
  product: "kProduct",
  sourceSku: "kSource",
  status: "kStatus",
  createdFrom: "kFrom",
  createdTo: "kTo",
  page: "kPage",
  sort: "kSort",
} as const;
