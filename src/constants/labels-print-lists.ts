/**
 * Thanh công cụ của ba danh sách cấu hình in (cách in, loại sản phẩm in, lịch sử quy tắc in) theo mẫu trang Sản phẩm
 * (backoffice-erp-ui mục 2–5): ô tìm chính, nút "Bộ lọc" / "Ẩn hiện cột", viên cấu hình đang bật.
 */

/** Khoá localStorage cột đang hiện — sở thích cá nhân, không lên URL (state-persistence). */
export const PRINT_LIST_STORAGE_KEYS = {
  methodColumns: "stockflow:admin:print-methods:columns",
  typeColumns: "stockflow:admin:print-product-types:columns",
  historyColumns: "stockflow:admin:print-history:columns",
} as const;

export const PRINT_LIST_LABELS = {
  summarySearch: "Tìm kiếm chính",
  summaryColumnSearch: "Tìm trong cột",
  /** Giá trị viên khi chưa lọc — như trang Sản phẩm. */
  all: "Tất cả",
  unused: "Chưa dùng",
  methodSearch: "Tìm cách in theo mã hoặc tên…",
  typeSearch: "Tìm loại theo mã, tên hoặc chất liệu…",
  filterSearch: "Tìm…",
  filterEmpty: "Không có lựa chọn",
  /** Chân bảng khi chỉ một trang: dòng đang hiện (sau lọc FE) / tổng đã tải. */
  caption: (shown: number, total: number) => `Hiển thị ${shown} / ${total}`,
  /** "Mã “SCR”, Tên “lụa”" — viên `Tìm trong cột`. */
  columnTerm: (label: string, value: string) => `${label} “${value}”`,
} as const;
