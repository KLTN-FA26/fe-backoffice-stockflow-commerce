/**
 * Nhãn, thông báo và lỗi của màn Hồ sơ hàng tồn (BE `InventoryItemController`).
 * Tách khỏi `labels.ts` cho gọn; `UI_LABELS.inventoryItem` trỏ về đây.
 */

/**
 * Nhãn mặc định của ô chọn SKU theo hồ sơ hàng tồn dùng chung (`InventoryItemCombobox`, BE `GET /inventory/items?q=`).
 * Màn nào cần lời riêng (vd danh mục NCC) truyền bộ nhãn cùng hình dạng qua prop `labels`.
 */
export const INVENTORY_ITEM_PICKER_LABELS = {
  placeholder: "Chọn SKU trong hồ sơ hàng tồn",
  search: "Tìm theo SKU hoặc mã vạch",
  loading: "Đang tìm hồ sơ hàng tồn…",
  empty: "Không có SKU phù hợp",
  // Chỉ lấy trang đầu kết quả (INVENTORY_ITEM_OPTIONS_PAGE_SIZE) — còn nữa thì nhắc gõ thêm
  moreResults: "Còn nhiều kết quả khác — gõ thêm SKU hoặc mã vạch để thu hẹp.",
  emptyButMore: "Các kết quả đầu không dùng được — gõ thêm SKU hoặc mã vạch để tìm SKU khác.",
  loadFailed: "Không tải được hồ sơ hàng tồn.",
  retry: "Thử lại",
  barcode: (code: string) => `Mã vạch ${code}`,
} as const;

export interface InventoryItemPickerLabels {
  placeholder: string;
  search: string;
  loading: string;
  empty: string;
  moreResults: string;
  emptyButMore: string;
  loadFailed: string;
  retry: string;
  barcode: (code: string) => string;
}

export const INVENTORY_ITEM_UI_LABELS = {
  title: "Tồn kho theo SKU",
  subtitle:
    "Logistics của từng SKU riêng của khách — mở khi báo giá đầu tiên của SKU được chuyển thành đơn.",
  searchPlaceholder: "Tìm SKU hoặc mã vạch",
  field: {
    sku: "SKU",
    unitOfMeasure: "Đơn vị tính",
    barcode: "Mã vạch",
    onHand: "Tồn",
    available: "Khả dụng",
    atp: "Có thể bán (ATP)",
    held: "Giữ / Phân bổ",
    byStatus: "Theo trạng thái",
    warehouses: "Kho",
    lots: "Lô",
    lastMovementAt: "Di chuyển gần nhất",
    customer: "Khách hàng",
  },
  /** Ô số của bảng (BE #555). */
  cell: {
    cartons: (count: number) => `${count.toLocaleString("vi-VN")} thùng`,
    held: (reserved: number, allocated: number) =>
      `Giữ ${reserved.toLocaleString("vi-VN")} · Phân bổ ${allocated.toLocaleString("vi-VN")}`,
    lots: (count: number) => `${count.toLocaleString("vi-VN")} lô`,
    oldestLot: (date: string) => `Cũ nhất ${date}`,
    lastOutbound: (date: string) => `Xuất gần nhất ${date}`,
    warehouseQty: (code: string, onHand: number) => `${code} ${onHand.toLocaleString("vi-VN")}`,
    noStock: "Hết hàng",
  },
  /** Docs 01 §3 "Chính sách tồn", BR-17 (chốt 2026-11-05) — cố định, không cấu hình. */
  stockRules: {
    title: "Chính sách tồn",
    tracking: "Theo dõi",
    trackingValue: "Theo lô (lô = mã Đơn sản xuất)",
    serial: "Số serial",
    serialValue: "Không theo dõi",
    expiry: "Hạn dùng",
    expiryValue: "Không theo dõi",
    removal: "Cách xuất kho",
    removalValue: "FIFO — nhập trước xuất trước",
    hint: "Áp dụng cố định cho mọi SKU; hệ thống tự gán lô khi nhập kho, không cần cấu hình.",
  },
  empty: {
    noItems: "Chưa có hồ sơ hàng tồn",
    noItemsHint:
      "Chỉ SKU riêng của khách đã có đơn mới có hồ sơ — hồ sơ mở tự động khi Sale chuyển báo giá thành đơn. Quy cách gốc và SKU riêng chưa có đơn không có hồ sơ.",
    noResults: "Không tìm thấy hồ sơ hàng tồn phù hợp",
    clearFilters: "Bỏ tìm kiếm",
    firstPage: "Về trang đầu",
  },
  invalidPage: "Trang không hợp lệ — đã quay về trang đầu.",
  editLogistics: "Sửa logistics",
  notFound: "Không tìm thấy hồ sơ hàng tồn này.",
  logisticsTitle: "Logistics",
  /** Thuộc về đâu — sản phẩm và quy cách gốc của SKU riêng (BE `InventoryItemSummaryResponse`). */
  owner: {
    product: "Sản phẩm",
    variant: "Biến thể",
    customer: "Khách hàng",
  },
  tabsLabel: "Thông tin tồn của SKU",
  notProvided: "Chưa có",
  listRefetching: "Đang tải lại danh sách hồ sơ hàng tồn",
  listCaption: (shown: number, total: number) => `Hiển thị ${shown} / ${total} hồ sơ hàng tồn`,
  /** Lọc "chỉ SKU còn hàng" (BE `inStock`, #555) — cần quyền đọc tồn. */
  inStock: {
    title: "Tồn kho",
    option: "Chỉ SKU còn hàng",
    chip: "Tồn kho",
    chipValue: "Còn hàng",
    search: "Tìm…",
    empty: "Không có lựa chọn",
  },
  summary: {
    search: "Tìm kiếm chính",
    scope: "Tìm theo",
    columns: "Cột hiển thị",
    none: "Chưa dùng",
  },
  yes: "Có",
  no: "Không",
} as const;
