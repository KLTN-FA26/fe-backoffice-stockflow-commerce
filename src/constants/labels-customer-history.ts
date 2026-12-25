/**
 * Screen copy of the customer history tab (BE `GET /orders/customer-history/{customerId}` and `/margins`, B3.2; THIET-KE
 * k.5). Import by path; not re-exported from `constants/index.ts`.
 */

/** BE `CustomerSalesHistoryService.MAX_ASKED_SKUS`: more SKUs asked at once is 400. */
export const CUSTOMER_HISTORY_MAX_SKUS = 100;

/** Page sizes of the two client-paged tables (the BE answers one list, no paging). */
export const CUSTOMER_HISTORY_PAGE_SIZES = [10, 20, 50] as const;

export const CUSTOMER_HISTORY_LABELS = {
  tab: "Lịch sử bán",
  /** Title of the card beside the price review and on the cost sheet detail. */
  card: "Lịch sử khách",
  summary: {
    title: "Tổng quan",
    completedOrders: "Đơn đã bán",
    revenue12m: "Doanh thu 12 tháng",
    revenueHint: "Trước thuế",
    firstOrderAt: "Đơn đầu tiên",
    latestOrderAt: "Đơn gần nhất",
    overdue: "Quá hạn",
    noOverdue: "Không có",
    failedDeliveries: "Giao thất bại",
    returns: "Trả hàng",
  },
  lastSold: {
    title: "Giá bán gần nhất",
    sku: "SKU",
    unitPrice: "Giá / cái",
    soldOn: "Ngày bán",
    order: "Đơn",
    neverSold: "Chưa bán",
    caption: (count: number) => `${count} SKU`,
  },
  margins: {
    title: "Giá vốn & biên",
    sku: "SKU",
    order: "Đơn",
    soldOn: "Ngày bán",
    unitPrice: "Giá / cái",
    cost: "Giá vốn lúc bán",
    margin: "Biên",
    noCost: "Chưa lưu",
    caption: (count: number) => `${count} lần bán`,
    empty: "Chưa có lần bán.",
    filteredEmpty: "Không có lần bán của SKU đã chọn.",
    loadError: "Không tải được giá vốn & biên.",
  },
  filter: {
    sku: "sku",
    search: "Tìm SKU…",
    none: "Không có SKU",
    clear: "Bỏ bộ lọc",
  },
  empty: "Chưa bán cho khách này.",
  loadError: "Không tải được lịch sử bán.",
  forbidden: "Bạn không có quyền xem lịch sử bán của khách này.",
  retry: "Thử lại",
  loading: "Đang tải lịch sử bán",
} as const;
