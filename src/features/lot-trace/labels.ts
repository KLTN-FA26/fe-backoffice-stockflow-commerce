/**
 * Truy xuất lô (HOP-DONG-API-1 §E10; docs 20 §4.7, BR-22) — chữ của màn. Đặt trong feature vì `src/constants` của đợt
 * này đã chốt (F0-FE).
 */

/** BE `LotTraceResponse.Lot.origin`: lô theo Đơn sản xuất, hoặc tồn đầu kỳ không có phiếu nhận (`UNTRACED`). */
export const LOT_ORIGINS = ["PRODUCTION_ORDER", "UNTRACED"] as const;
export type LotOrigin = (typeof LOT_ORIGINS)[number];

/** Khoá localStorage số dòng mỗi trang (`usePagedList`). */
export const LOT_TRACE_STORAGE_KEY = "stockflow.page-config.lot-trace";

export const LOT_TRACE_LABELS = {
  pageTitle: "Truy xuất lô",
  notFoundTitle: "Không tìm thấy lô",
  notFoundDescription: "Lô không tồn tại hoặc không thuộc kho bạn được xem.",
  forbiddenDescription: "Bạn không xem được lô của kho này.",
  noReadDescription: "Bạn chưa có quyền truy xuất lô.",
  backToList: "Về danh sách lô",
  noun: "lô",
  emptyTitle: "Chưa có lô",
  emptyDescription: "Lô hình thành khi nhập kho theo Đơn sản xuất.",
  filters: {
    sku: "SKU",
    skuPlaceholder: "Mã SKU",
    lotNumber: "Mã lô",
    lotNumberPlaceholder: "Mã lô",
    warehouse: "Kho",
    warehouseAll: "Mọi kho",
    from: "Nhập từ",
    to: "đến",
    orderChip: "Đơn",
    clear: "Bỏ lọc",
  },
  columns: {
    lotNumber: "Mã lô",
    sku: "SKU",
    origin: "Nguồn gốc",
    warehouse: "Kho nhận",
    receivedAt: "Ngày nhập",
    received: "Đã nhập",
    onHand: "Còn trong kho",
    held: "Đang giữ",
  },
  origin: {
    productionOrder: (code: string) => `Đơn sản xuất ${code}`,
    untraced: "Chưa truy được nguồn gốc",
    unknown: "Không rõ nguồn gốc",
  },
  units: (n: string) => `${n} cái`,
  detail: {
    tabs: { overview: "Tổng quan", movements: "Sổ biến động" },
    tabsLabel: "Thông tin lô",
    summary: "Thông tin lô",
    received: "Đã nhập",
    onHand: "Còn trong kho",
    available: "Còn trống để giữ",
    held: "Đang giữ cho đơn",
    receivingWarehouse: "Kho nhận",
    receivedAt: "Ngày nhập đầu tiên",
    balances: "Tồn theo vị trí",
    balancesEmpty: "Lô không còn thùng nào trong kho.",
    location: "Vị trí",
    quantity: "Số lượng",
    status: "Tình trạng",
    holds: "Đang giữ cho đơn",
    holdsEmpty: "Không có khoản giữ nào.",
    orders: "Đơn đã lấy hàng",
    ordersEmpty: "Chưa có đơn nào lấy hàng của lô.",
    order: "Đơn",
    picked: "Đã lấy hàng",
    putBack: "Đã trả lại kệ",
    ordersNote: "Số lấy khỏi kệ cho đơn — tình trạng giao cho khách xem ở trang đơn.",
  },
  movements: {
    noun: "dòng sổ",
    emptyTitle: "Chưa có biến động",
    emptyDescription: "Lô chưa có dòng sổ kho nào.",
    occurredAt: "Thời điểm",
    type: "Loại",
    units: "Số cái",
    lpn: "Thùng (LPN)",
    route: "Từ → đến",
    reference: "Chứng từ",
  },
} as const;
