/**
 * Xuất–nhập–tồn (HOP-DONG-API-1 §E9) — chữ của màn. Đặt trong feature vì `src/constants` của đợt này đã chốt (F0-FE);
 * không import gì ngoài chính feature.
 */

/** BE `StockSummaryLine.column` (§C-R R-1) — cột của báo cáo mà dòng sổ được tính vào. */
export const STOCK_SUMMARY_LINE_COLUMNS = [
  "RECEIVED",
  "RETURNED",
  "PUT_BACK",
  "PICKED",
  "ADJUSTED_IN",
  "ADJUSTED_OUT",
  "OTHER_IN",
  "OTHER_OUT",
] as const;
export type StockSummaryLineColumn = (typeof STOCK_SUMMARY_LINE_COLUMNS)[number];

/** BE `StockSummaryResponse.Row.cartonNote`: `NONE`, hoặc vì sao số thùng để trống. */
export const STOCK_SUMMARY_CARTON_NOTES = ["NONE", "NO_CARTON_UNIT", "NOT_WHOLE_CARTONS"] as const;

export const STOCK_SUMMARY_LABELS = {
  pageTitle: "Xuất nhập tồn",
  notFoundTitle: "Không tìm thấy kho",
  notFoundDescription: "Kho đang lọc không còn tồn tại. Bỏ bộ lọc kho rồi xem lại.",
  forbiddenDescription: "Bạn không xem được báo cáo của kho này.",
  noReadDescription: "Bạn chưa có quyền xem báo cáo xuất–nhập–tồn.",
  noun: "dòng",
  emptyTitle: "Không có biến động",
  emptyDescription: "Kỳ này không có SKU nào có tồn hoặc biến động.",
  retry: "Thử lại",
  filters: {
    from: "Từ ngày",
    to: "Đến ngày",
    warehouse: "Kho",
    warehouseAll: "Mọi kho",
    sku: "SKU",
    skuPlaceholder: "Mã SKU",
    includeZero: "Hiện dòng bằng 0",
    customerChip: "Khách hàng",
    clear: "Bỏ bộ lọc",
  },
  range: {
    invalid: "Ngày chưa hợp lệ — chọn lại từ ngày và đến ngày.",
    reversed: "Từ ngày đang sau đến ngày — chọn lại khoảng ngày.",
    tooLong:
      "Khoảng ngày dài hơn 366 ngày — báo cáo chỉ xem tối đa 366 ngày một lần. Thu hẹp khoảng ngày.",
  },
  export: {
    action: "Xuất Excel",
    exporting: "Đang xuất…",
    fallbackName: "xuat-nhap-ton.xlsx",
    failed: "Không xuất được file. Thử lại sau.",
  },
  columns: {
    /** SKU with its warehouse under it: one identifying column, so the ten figures fit 1440px. */
    sku: "SKU · kho",
    owner: "Khách hàng",
    unitsPerCarton: "Cái/thùng",
    /** The unit is in the header, once, and not after every figure: "33.000" over "33 thùng". */
    opening: "Tồn đầu (cái)",
    received: "Nhập sản xuất (cái)",
    returned: "Nhập hoàn (cái)",
    putBack: "Nhập lại kệ (cái)",
    picked: "Xuất lấy hàng (cái)",
    adjustedIn: "Điều chỉnh tăng (cái)",
    adjustedOut: "Điều chỉnh giảm (cái)",
    otherIn: "Nhập khác (cái)",
    otherOut: "Xuất khác (cái)",
    closing: "Tồn cuối (cái)",
  },
  cartons: (n: string) => `${n} thùng`,
  /** Chú thích khi số thùng để trống (mã `cartonNote` của BE; `NONE` không có chú thích). */
  cartonNote: {
    NO_CARTON_UNIT: "SKU chưa khai số cái mỗi thùng — báo cáo chỉ tính theo cái.",
    NOT_WHOLE_CARTONS: "Có số không chia hết thành thùng chẵn — số thùng để trống, xem số cái.",
    UNKNOWN: "Số thùng để trống — xem số cái.",
  },
  noOwner: "—",
  lines: {
    title: (sku: string) => `Biến động ${sku}`,
    subtitle: (warehouse: string, from: string, to: string) => `${warehouse} · ${from} – ${to}`,
    noun: "dòng sổ",
    emptyTitle: "Không có dòng sổ",
    emptyDescription: "SKU này không có biến động nào được tính vào báo cáo trong kỳ.",
    occurredAt: "Thời điểm",
    column: "Cột",
    movementType: "Loại biến động",
    lpn: "Thùng (LPN)",
    units: "Số cái",
    route: "Từ → đến",
    order: "Đơn",
    unknownColumn: "Khác",
  },
  lineColumns: {
    RECEIVED: "Nhập sản xuất",
    RETURNED: "Nhập hoàn",
    PUT_BACK: "Nhập lại kệ",
    PICKED: "Xuất lấy hàng",
    ADJUSTED_IN: "Điều chỉnh tăng",
    ADJUSTED_OUT: "Điều chỉnh giảm",
    OTHER_IN: "Nhập khác",
    OTHER_OUT: "Xuất khác",
  } satisfies Record<StockSummaryLineColumn, string>,
} as const;
