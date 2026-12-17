/**
 * Vietnamese labels of the quote round's enums (`quote-costing.ts`), 1–3 words each. Screen copy of a package goes in
 * that package's own `labels-<package>.ts`, not here.
 */

import type {
  BandLayer,
  CostRequestCancelKind,
  CostRequestSourceKind,
  CostRequestStatus,
  CostSheetOrigin,
  CostSheetState,
  MarginLayer,
  MarginReportBasis,
  MarginReportRowKind,
  OrderProgressParty,
  OrderProgressStep,
  PlateAction,
  PlateFeeDecision,
  PlateFeeReason,
  PlateFeeState,
  PlateRetiredKind,
  PlateSetCause,
  PlateSetChangeAction,
  PlateSetStatus,
  PrintDifference,
  PriceCheckVerdict,
  PriceReviewFiguresAt,
  PriceZone,
  ProgressStepState,
  QuoteRequestHolderRole,
  QuoteRequestProgressStep,
  RequoteRefusal,
} from "./quote-costing";

/** Sales' chip of a break — never "dưới giá vốn" (BR-Q10). */
export const PRICE_CHECK_VERDICT_LABELS = {
  AT_OR_ABOVE_SUGGESTED: "Đạt giá đề xuất",
  DISCRETION: "Trong khung",
  BELOW_FLOOR: "Dưới giá sàn",
  NO_COST: "Chưa có giá vốn",
  COST_EXPIRED: "Giá vốn hết hạn",
  BELOW_LOWEST_BREAK: "Dưới mức thấp nhất",
  /** No price typed, a cost there: the BE prices the line at its suggestion. */
  NOT_PRICED: "Lấy giá đề xuất",
} as const satisfies Record<PriceCheckVerdict, string>;

export const PRICE_ZONE_LABELS = {
  AT_OR_ABOVE_SUGGESTED: "Đạt đề xuất",
  DISCRETION: "Trong khung",
  BELOW_FLOOR: "Dưới sàn",
  BELOW_COST: "Dưới giá vốn",
} as const satisfies Record<PriceZone, string>;

export const MARGIN_LAYER_LABELS = {
  DEFAULT: "Mặc định",
  PRODUCT_TYPE: "Loại sản phẩm",
  SKU: "Khung riêng",
} as const satisfies Record<MarginLayer, string>;

export const BAND_LAYER_LABELS = {
  ...MARGIN_LAYER_LABELS,
  SKU_BREAK: "Khung riêng theo mức",
} as const satisfies Record<BandLayer, string>;

export const PRICE_REVIEW_FIGURES_AT_LABELS = {
  NOW: "Hiện hành",
  APPROVAL: "Lúc duyệt",
  SUBMISSION: "Lúc gửi duyệt",
} as const satisfies Record<PriceReviewFiguresAt, string>;

export const PLATE_FEE_DECISION_LABELS = {
  REQUIRED: "Bắt buộc",
  REFUSED: "Không tính",
  NOT_READY: "Chưa sẵn",
} as const satisfies Record<PlateFeeDecision, string>;

export const PLATE_FEE_REASON_LABELS = {
  FIRST_MAKING: "Làm khuôn lần đầu",
  PER_RUN: "Làm mỗi lần in",
  REMAKE: "Làm lại khuôn",
  UNPAID_MAKING: "Khuôn chưa thu",
  USABLE_SET: "Khuôn còn dùng",
  FEE_CARRIED: "Đơn khác đã thu",
  COMPANY_BORNE: "Công ty chịu",
  SHARED_ON_QUOTE: "Dòng khác đã tính",
  // NOT_READY: what is missing, so the Production Coordinator knows what to enter on the plate set.
  PLATE_REMAKE_COST_MISSING: "Bộ khuôn chưa có giá làm lại",
  PLATE_COST_MISSING: "Bộ khuôn chưa có giá khuôn",
  PLATE_SET_MISSING: "SKU chưa có bộ khuôn",
} as const satisfies Record<PlateFeeReason, string>;

export const PLATE_SET_STATUS_LABELS = {
  NOT_MADE: "Chưa làm",
  IN_USE: "Đang dùng",
  RETIRED: "Ngừng dùng",
} as const satisfies Record<PlateSetStatus, string>;

export const PLATE_SET_CAUSE_LABELS = {
  NEW_DESIGN: "Thiết kế mới",
  PARTIAL: "Làm một phần",
  PER_RUN: "Mỗi lần in",
  REMAKE_EXPIRED: "Hết hạn lưu",
  REMAKE_WORN: "Khuôn mòn",
  REMAKE_WORKSHOP: "Lỗi nhà in",
  REMAKE_PRODUCER: "Đổi nhà in",
  BACKFILL: "Bổ sung dữ liệu",
} as const satisfies Record<PlateSetCause, string>;

export const PLATE_FEE_STATE_LABELS = {
  NONE: "Không thu",
  OWED: "Chưa thu",
  CARRIED: "Đã tính vào đơn",
  BORNE: "Công ty chịu",
} as const satisfies Record<PlateFeeState, string>;

export const PLATE_RETIRED_KIND_LABELS = {
  WORN: "Khuôn mòn",
  DAMAGED_OR_LOST_BY_WORKSHOP: "Nhà in làm hỏng / mất",
  OTHER: "Lý do khác",
  REPLACED: "Đã thay bộ mới",
  SKU_RETIRED: "SKU ngừng",
} as const satisfies Record<PlateRetiredKind, string>;

export const PLATE_SET_CHANGE_ACTION_LABELS = {
  CREATED: "Tạo",
  COST_CORRECTED: "Sửa giá khuôn",
  MADE: "Đã làm",
  EXTENDED: "Gia hạn",
  TRANSFERRED: "Chuyển nhà in",
  RETIRED: "Ngừng dùng",
  SKU_ADDED: "Thêm SKU",
  FEE_RECORDED: "Ghi phí khuôn",
  FEE_RELEASED: "Trả phí khuôn",
  BASE_ADOPTED: "Nhận khuôn gốc",
} as const satisfies Record<PlateSetChangeAction, string>;

export const PLATE_ACTION_LABELS = {
  TRANSFER: "Chuyển khuôn",
  NEW_AT_PRODUCER: "Làm khuôn mới",
} as const satisfies Record<PlateAction, string>;

export const COST_SHEET_STATE_LABELS = {
  VALID: "Còn hiệu lực",
  EXPIRED: "Hết hạn",
  SUPERSEDED: "Đã thay",
} as const satisfies Record<CostSheetState, string>;

export const COST_SHEET_ORIGIN_LABELS = {
  ENTERED: "Nhập tay",
  EXTENDED: "Gia hạn",
  COPIED_FROM_PARENT: "Chép từ mã cũ",
} as const satisfies Record<CostSheetOrigin, string>;

export const PRINT_DIFFERENCE_LABELS = {
  METHOD: "Cách in",
  LAYOUT: "Bố cục",
  COLOUR_COUNT: "Số màu",
  PLATE_COUNT: "Số khuôn",
  INKS: "Màu mực",
} as const satisfies Record<PrintDifference, string>;

export const COST_REQUEST_STATUS_LABELS = {
  OPEN: "Chờ giá vốn",
  FULFILLED: "Đã có giá vốn",
  CANCELLED: "Đã huỷ",
} as const satisfies Record<CostRequestStatus, string>;

export const COST_REQUEST_SOURCE_KIND_LABELS = {
  QUOTE_REQUEST: "Yêu cầu báo giá",
  SALES_ASK: "Sale xin giá",
  REQUOTE: "Báo giá lại",
  MERGE_ASK: "Khách gộp yêu cầu",
} as const satisfies Record<CostRequestSourceKind, string>;

export const COST_REQUEST_CANCEL_KIND_LABELS = {
  BY_SALES: "Sale huỷ",
  REQUEST_CLOSED: "Yêu cầu đã đóng",
  SKU_RETIRED: "SKU ngừng",
} as const satisfies Record<CostRequestCancelKind, string>;

export const REQUOTE_REFUSAL_LABELS = {
  NOT_ACCEPTED: "Chưa được chấp nhận",
  CANCELLED: "Đã huỷ",
  OTHER_CUSTOMER: "Khách khác",
  SKU_INACTIVE: "SKU ngừng",
} as const satisfies Record<RequoteRefusal, string>;

export const PROGRESS_STEP_STATE_LABELS = {
  DONE: "Xong",
  CURRENT: "Đang làm",
  TODO: "Chưa tới",
  SKIPPED: "Bỏ qua",
} as const satisfies Record<ProgressStepState, string>;

export const QUOTE_REQUEST_PROGRESS_STEP_LABELS = {
  SALES_REVIEW: "Sale xem",
  TECHNICAL_REVIEW: "Duyệt kỹ thuật",
  COSTING: "Giá vốn",
  DRAFTING: "Lập báo giá",
  PRICE_REVIEW: "Duyệt giá",
  SENT: "Đã gửi",
  CUSTOMER_ANSWER: "Khách trả lời",
} as const satisfies Record<QuoteRequestProgressStep, string>;

export const QUOTE_REQUEST_HOLDER_ROLE_LABELS = {
  SALES: "Sale",
  PRODUCTION_COORDINATOR: "Điều phối sản xuất",
  ACCOUNTANT: "Kế toán",
  SALES_MANAGER: "Quản lý kinh doanh",
  CUSTOMER: "Khách hàng",
} as const satisfies Record<QuoteRequestHolderRole, string>;

export const ORDER_PROGRESS_STEP_LABELS = {
  CONTRACT: "Hợp đồng",
  PAYMENT: "Thanh toán",
  PRODUCTION: "Sản xuất",
  RECEIVING: "Nhập kho",
  PICKING: "Lấy hàng",
  CARTON_CHECK: "Kiểm thùng",
  VEHICLE: "Xếp xe",
  DEPARTED: "Xuất kho",
  IN_TRANSIT: "Đang giao",
  DELIVERED: "Đã giao",
} as const satisfies Record<OrderProgressStep, string>;

export const ORDER_PROGRESS_PARTY_LABELS = {
  SALES: "Sale",
  SALES_MANAGER: "Quản lý kinh doanh",
  ACCOUNTANT: "Kế toán",
  CUSTOMER: "Khách hàng",
  PRODUCTION_COORDINATOR: "Điều phối sản xuất",
  PRODUCER: "Nhà in",
  WAREHOUSE: "Kho",
  DRIVER: "Tài xế",
} as const satisfies Record<OrderProgressParty, string>;

export const MARGIN_REPORT_BASIS_LABELS = {
  QUOTES: "Báo giá đã gửi",
  ORDERS: "Đơn đã chốt",
} as const satisfies Record<MarginReportBasis, string>;

export const MARGIN_REPORT_ROW_KIND_LABELS = {
  STANDARD: "Báo giá",
  SUPPLEMENT: "Bổ sung",
  PLATE: "Khuôn",
} as const satisfies Record<MarginReportRowKind, string>;
