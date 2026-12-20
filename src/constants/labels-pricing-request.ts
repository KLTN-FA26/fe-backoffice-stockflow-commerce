/**
 * Yêu cầu xin giá (HOP-DONG-API 18/12 §2, §6.1; QUYET-DINH 18/12 bước 2-3): nhãn enum và chữ của màn danh sách, chi tiết,
 * "Chốt yêu cầu". Import thẳng `@/constants/labels-pricing-request`. Không có chữ nào kèm giá vốn: Sale đọc màn này.
 * Chữ phụ trên màn tối đa 1-3 từ (ghi nhớ "UI notes short or none").
 */

import type {
  PricingRequestSource,
  PricingRequestStatus,
  RouteCause,
  RouteChangeStatus,
} from "./quote-costing";

export const PRICING_REQUEST_STATUS_LABELS = {
  AWAITING_ROUTE: "Chờ chọn xưởng & kho",
  AWAITING_COST: "Chờ giá vốn",
  COSTED: "Đã có giá",
  QUOTED: "Đã lập báo giá",
  RETURNED: "Trả lại",
  CANCELLED: "Đã huỷ",
  SUPERSEDED: "Đã thay",
} as const satisfies Record<PricingRequestStatus, string>;

export const PRICING_REQUEST_SOURCE_LABELS = {
  QUOTE_REQUEST: "Yêu cầu của khách",
  REORDER: "Đặt lại",
  REQUOTE: "Báo giá lại",
  MERGE: "Khách gộp yêu cầu",
  SUPPLEMENT: "Bổ sung đơn",
} as const satisfies Record<PricingRequestSource, string>;

export const ROUTE_CAUSE_LABELS = {
  INITIAL: "Khoá lần đầu",
  CORRECTION: "Sửa trước giá vốn",
  CHANGE: "Đổi phương án",
} as const satisfies Record<RouteCause, string>;

export const ROUTE_CHANGE_STATUS_LABELS = {
  REQUESTED: "Chờ tính giá vốn",
  AWAITING_APPROVAL: "Chờ duyệt",
  APPLIED: "Đã đổi",
  REJECTED: "Từ chối",
  WITHDRAWN: "Đã rút",
} as const satisfies Record<RouteChangeStatus, string>;

/** Ai đang giữ yêu cầu ở mỗi trạng thái — cột "Đang ở" và dải trạng thái. */
export const PRICING_REQUEST_HOLDER_LABELS = {
  AWAITING_ROUTE: "Điều phối",
  AWAITING_COST: "Kế toán",
  COSTED: "Sale",
  QUOTED: "Sale",
  RETURNED: "Sale",
  CANCELLED: null,
  SUPERSEDED: null,
} as const satisfies Record<PricingRequestStatus, string | null>;

export const PRICING_REQUEST_LABELS = {
  pageTitle: "Yêu cầu xin giá",
  routingQueueTitle: "Chọn xưởng & kho",
  noun: "yêu cầu",
  notFoundTitle: "Không tìm thấy yêu cầu",
  notFoundDescription: "Yêu cầu không tồn tại hoặc bạn không phụ trách khách này.",
  forbiddenDescription: "Bạn không có quyền xem yêu cầu xin giá.",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền xem yêu cầu xin giá.",
  emptyTitle: "Chưa có yêu cầu xin giá",
  emptyDescription: "Từ yêu cầu của khách",
  createTooltip: "Tạo yêu cầu xin giá cho SKU sẵn có",
  createAria: "Tạo mới yêu cầu xin giá",
  revision: (number: string, revisionNo: number) =>
    revisionNo > 1 ? `${number}/${revisionNo}` : number,
  overdue: "Quá hạn",
  reused: "Dùng lại giá",
  dash: "—",
  cartonsUnit: "thùng",
  col: {
    number: "Số yêu cầu",
    customer: "Khách hàng",
    source: "Nguồn",
    lines: "SKU",
    cartons: "Số thùng",
    batches: "Số đợt",
    delivery: "Giao tới",
    warehouse: "Kho xuất",
    holder: "Đang ở",
    dueAt: "Hạn bước",
    confirmedAt: "Ngày chốt",
    quote: "Báo giá",
    status: "Trạng thái",
    actions: "Thao tác",
  },
  filter: {
    status: "trạng thái",
    statusSearch: "Tìm trạng thái…",
    empty: "Không có",
    step: "bước",
    overdue: "hạn",
    overdueOnly: "Quá hạn",
    notOverdue: "Còn hạn",
    mine: "Khách tôi phụ trách",
    search: "Tìm số yêu cầu, khách…",
  },
  summary: {
    status: "Trạng thái",
    step: "Bước",
    overdue: "Hạn",
    mine: "Phạm vi",
    search: "Tìm kiếm chính",
    all: "Tất cả",
  },
  steps: { ROUTING: "Chờ chọn xưởng & kho", COSTING: "Chờ giá vốn" },
  actions: {
    view: "Xem chi tiết",
    lockRoute: "Khoá phương án",
    correctRoute: "Sửa phương án",
    returnRouting: "Trả lại Sale",
    enterCosts: "Nhập giá vốn",
    returnCosting: "Trả lại Sale",
    drawQuote: "Lập báo giá",
    openQuote: "Mở báo giá",
    revise: "Gửi lại bản sửa",
    cancel: "Huỷ yêu cầu",
    askRouteChange: "Xin đổi phương án",
    more: "Thao tác khác",
  },
  dialogs: {
    cancelTitle: "Huỷ yêu cầu xin giá?",
    cancelDescription: "Điều phối và Kế toán không xử lý yêu cầu này nữa.",
    returnTitle: "Trả lại Sale?",
    returnDescription: "Sale sửa rồi gửi lại, hoặc huỷ.",
    reason: "Lý do",
  },
  toasts: {
    created: (number: string) => `Đã chuyển ${number}`,
    revised: (number: string) => `Đã gửi lại ${number}`,
    cancelled: "Đã huỷ yêu cầu",
    returned: "Đã trả lại Sale",
    routed: "Đã khoá phương án",
    costedAtOnce: "Dùng lại giá vốn",
    quoteDrawn: (number: string) => `Đã lập ${number}`,
  },
} as const;

/** Trang chi tiết một yêu cầu. */
export const PRICING_REQUEST_DETAIL_LABELS = {
  stripLabel: "Tiến độ yêu cầu",
  facts: {
    customer: "Khách hàng",
    project: "Dự án",
    source: "Nguồn",
    confirmedBy: "Sale chốt",
    holder: "Đang ở",
    dueAt: "Hạn bước",
    validUntil: "Giá vốn đến",
    quote: "Báo giá",
    batches: "Số đợt",
    requestedDate: "Ngày giao mong muốn",
  },
  linesTitle: "Dòng hàng",
  batchesTitle: "Theo đợt",
  addressTitle: "Giao tới",
  routeTitle: "Phương án đã khoá",
  revisionsTitle: "Các bản",
  historyTitle: "Lịch sử phương án",
  salesNote: "Ghi chú của Sale",
  /** HOP-DONG-API-L6 §F(1): lý do Sale ghi khi có dòng dưới MOQ. */
  belowMoqNote: "Dưới tối thiểu",
  productionNote: "Ghi chú sản xuất",
  returned: (by: string, reason: string) => `${by} trả lại: ${reason}`,
  cancelled: (by: string, reason: string) => `${by} huỷ: ${reason}`,
  superseded: "Đã có bản mới",
  openRouteChange: "Đang xin đổi phương án",
  reusedFrom: (number: string) => `Dùng lại giá của ${number}`,
  col: {
    lineNo: "#",
    sku: "SKU",
    product: "Sản phẩm",
    unitsPerCarton: "Cái/thùng",
    cartons: "Số thùng",
    units: "Số cái",
    batch: (no: number) => `Đợt ${no}`,
    producer: "Xưởng in",
    warehouse: "Kho xuất",
    routeNo: "Bản",
    cause: "Lý do khoá",
    lockedBy: "Người khoá",
    lockedAt: "Lúc",
    revision: "Bản",
    confirmedAt: "Ngày chốt",
    status: "Trạng thái",
    volume: "Thể tích (m³)",
    weight: "Khối lượng (kg)",
  },
  producerHidden: "—",
} as const;
