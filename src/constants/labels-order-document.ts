import { CARTON_CHECK_UI_LABELS } from "./labels-carton-check";
import { DOCUMENT_LABELS } from "./labels-document";

/**
 * Words of the order as one business paper: the quote's own columns and units (`DOCUMENT_LABELS`), and what only an order
 * has - where its goods stand, its papers, what the customer has paid. The amounts are named by `ORDER_FINANCE_LABELS`.
 */
export const ORDER_DOCUMENT_LABELS = {
  ...DOCUMENT_LABELS,
  sheet: "Tờ đơn hàng",
  profile: "Hồ sơ đơn hàng",
  lifecycle: "Vòng đời đơn hàng",
  delivery: {
    ...DOCUMENT_LABELS.delivery,
    address: "Địa chỉ giao",
    warehouse: "Kho xuất",
    warehouseChosen: "Đã chọn",
    warehouseNone: "Chưa chọn",
    next: "Đợt giao tới",
    batchOf: (seq: number, count: number) => `Đợt ${seq}/${count}`,
  },
  papers: {
    title: "Chứng từ",
    placedAt: "Ngày đặt",
    quote: "Báo giá",
    openQuote: "Mở báo giá",
    contract: "Hợp đồng",
  },
  lines: {
    title: "Dòng hàng",
    caption: "Dòng hàng của đơn",
    /** The column's name for whoever sees no prices, so no fees either. */
    goods: "Hàng hoá",
    held: "Đã giữ",
    heldOf: (held: string, cartons: string) => `${held}/${cartons} thùng`,
    delivered: "Đã giao",
    closed: (units: string) => `${units} cái không giao`,
    printed: "In theo thiết kế",
    noProduction: "Chưa có đơn sản xuất",
    productionLoading: "Đang tải đơn sản xuất",
    productionOrder: (code: string) => `Đơn sản xuất ${code}`,
    received: (received: string, cartons: string) => `Nhập kho ${received}/${cartons} thùng`,
  },
  money: {
    title: "Tổng đơn hàng",
    collected: "Đã thu",
    collectedInFull: "Đã thu đủ",
    outstanding: "Còn phải thu",
    /** Only the installments that are late, not all that is left; the days are the latest one's. */
    overdue: (days: number) => `Có đợt quá hạn ${days} ngày`,
  },
  milestones: {
    title: "Các mốc đã qua",
    released: "Xuất kho",
    checked: CARTON_CHECK_UI_LABELS.checkedAt,
    handedOver: "Bàn giao vận chuyển",
    delivered: "Đã giao",
    completed: "Hoàn tất",
    closed: "Đã đóng sổ",
    deliveryFailed: "Giao thất bại",
    unknownReason: "Không rõ",
  },
  /** A failed load must not look like there is nothing. */
  failed: "Không tải được",
} as const;
