/**
 * Yêu cầu xin giá (HOP-DONG-API 18/12 §2, §6.1; QUYET-DINH 18/12 bước 2-3): nhãn enum và chữ của màn danh sách, chi tiết,
 * "Chốt yêu cầu". Import thẳng `@/constants/labels-pricing-request`. Không có chữ nào kèm giá vốn: Sale đọc màn này.
 * Chữ phụ trên màn tối đa 1-3 từ (ghi nhớ "UI notes short or none").
 */

import type { PricingRequestSource, PricingRequestStatus } from "./quote-costing";

export const PRICING_REQUEST_STATUS_LABELS = {
  AWAITING_ROUTE: "Chờ xác nhận đáp ứng",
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
  routingQueueTitle: "Xác nhận đáp ứng",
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
  /** Under "Số thùng" in the list. */
  batchCount: (count: number) => `${count} đợt`,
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
    holder: "Đang ở",
    dueAt: "Hạn xử lý",
    confirmedAt: "Ngày chốt",
    quote: "Báo giá",
    status: "Trạng thái",
  },
  filter: {
    status: "trạng thái",
    statusSearch: "Tìm trạng thái…",
    empty: "Không có",
    step: "đang ở",
    overdue: "hạn",
    overdueOnly: "Quá hạn",
    notOverdue: "Còn hạn",
    mine: "Khách của tôi",
    search: "Tìm theo số yêu cầu hoặc khách",
  },
  summary: {
    status: "Trạng thái",
    step: "Đang ở",
    overdue: "Hạn",
    mine: "Phạm vi",
    search: "Tìm kiếm chính",
    all: "Tất cả",
  },
  steps: { ROUTING: "Chờ xác nhận đáp ứng", COSTING: "Chờ giá vốn" },
  actions: {
    confirmFeasibility: "Xác nhận đáp ứng",
    returnRouting: "Trả lại Sale",
    enterCosts: "Nhập giá vốn",
    returnCosting: "Trả lại Sale",
    drawQuote: "Lập báo giá",
    openQuote: "Mở báo giá",
    revise: "Gửi lại bản sửa",
    cancel: "Huỷ yêu cầu",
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
    confirmed: "Đã xác nhận đáp ứng",
    costedAtOnce: "Dùng lại giá vốn",
    quoteDrawn: (number: string) => `Đã lập ${number}`,
  },
} as const;

/** Trang chi tiết một yêu cầu. */
export const PRICING_REQUEST_DETAIL_LABELS = {
  stripLabel: "Tiến độ yêu cầu",
  /** Beside the step now waited for: who holds it and by when. */
  waitsFor: (holder: string | null, until: string) =>
    holder ? `${holder}, hạn ${until}` : `Hạn ${until}`,
  facts: {
    project: "Dự án",
    source: "Nguồn",
    confirmedBy: "Sale chốt",
    validUntil: "Giá vốn đến",
    quote: "Báo giá",
    requestedDate: "Ngày giao mong muốn",
    feasibility: "Điều phối xác nhận",
    load: "Tổng hàng",
  },
  cartons: (count: string) => `${count} thùng`,
  volume: (m3: string) => `${m3} m³`,
  weight: (kg: string) => `${kg} kg`,
  openCosts: "Xem giá vốn",
  linesTitle: "Dòng hàng",
  batchesTitle: "Theo đợt",
  addressTitle: "Giao tới",
  revisionsTitle: "Các bản",
  batchesCount: (count: number) => `Theo đợt (${count})`,
  salesNote: "Ghi chú của Sale",
  /** HOP-DONG-API-L6 §F(1): lý do Sale ghi khi có dòng dưới MOQ. */
  belowMoqNote: "Dưới tối thiểu",
  feasibilityNote: "Ghi chú Điều phối",
  returned: (by: string, reason: string) => `${by} trả lại: ${reason}`,
  cancelled: (by: string, reason: string) => `${by} huỷ: ${reason}`,
  superseded: "Đã có bản mới",
  reusedFrom: (number: string) => `Dùng lại giá của ${number}`,
  col: {
    lineNo: "#",
    sku: "SKU",
    product: "Sản phẩm",
    unitsPerCarton: "Cái/thùng",
    cartons: "Số thùng",
    units: "Số cái",
    batch: (no: number) => `Đợt ${no}`,
    revision: "Bản",
    confirmedAt: "Ngày chốt",
    status: "Trạng thái",
    volume: "Thể tích (m³)",
    weight: "Khối lượng (kg)",
    batchNo: "Đợt",
    date: "Ngày giao",
  },
} as const;
