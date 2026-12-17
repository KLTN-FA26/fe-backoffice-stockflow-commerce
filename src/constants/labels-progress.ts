/**
 * Tiến độ (kế hoạch báo giá 8.1, 8.2; BE `QuoteRequestProgressController`, `OrderProgressController`): nhãn bước, trạng
 * thái bước, người đang giữ, lý do vướng. Mã nguyên văn BE ở khoá; nhãn 1–3 chữ (ý chủ dự án). Mã lạ → nhãn dự phòng ở
 * chỗ đọc, không hiện mã thô.
 */

import { DELIVERY_BATCH_STATE_LABELS } from "./labels-order-delivery-window";

/** BE `DONE / CURRENT / TODO / SKIPPED` của cả hai tiến độ. */
export const PROGRESS_STATE_LABELS = {
  DONE: "Xong",
  CURRENT: "Đang làm",
  TODO: "Chưa tới",
  SKIPPED: "Bỏ qua",
} as const;

/** Người giữ bước (BE `HolderRole` / `Party`): vai trò, không phải tên người. */
export const PROGRESS_HOLDER_LABELS: Readonly<Record<string, string>> = {
  SALES: "Sale",
  SALES_MANAGER: "QL bán hàng",
  ACCOUNTANT: "Kế toán",
  CUSTOMER: "Khách",
  PRODUCTION_COORDINATOR: "Điều phối SX",
  PRODUCER: "Nhà in",
  WAREHOUSE: "Kho",
  DRIVER: "Tài xế",
};

/** BE `QuoteRequestProgress.StepKey` — bảy bước của yêu cầu báo giá. */
export const QUOTE_REQUEST_PROGRESS_LABELS = {
  title: "Tiến độ",
  ariaSteps: "Tiến độ yêu cầu báo giá",
  steps: {
    SALES_REVIEW: "Sale xem",
    TECHNICAL_REVIEW: "Duyệt kỹ thuật",
    COSTING: "Giá vốn",
    DRAFTING: "Soạn báo giá",
    PRICE_REVIEW: "Duyệt giá",
    SENT: "Gửi khách",
    CUSTOMER_ANSWER: "Khách trả lời",
  },
  outcomes: {
    ACCEPTED: "Khách đồng ý",
    CHANGES_REQUESTED: "Khách xin sửa",
  } as Readonly<Record<string, string>>,
} as const;

/** BE `OrderProgressSteps.Key` — mười bước của một đợt giao. */
export const ORDER_PROGRESS_STEP_LABELS = {
  CONTRACT: "Hợp đồng",
  PAYMENT: "Thanh toán",
  PRODUCTION: "Sản xuất",
  RECEIVING: "Nhập kho",
  PICKING: "Lấy hàng",
  CARTON_CHECK: "Kiểm thùng",
  VEHICLE: "Xếp xe",
  DEPARTED: "Xe rời kho",
  IN_TRANSIT: "Đang đi",
  DELIVERED: "Đã giao",
} as const;

/**
 * Lý do vướng của một đợt (BE `OrderProgressService.StepView.stuckReason`): `HOLD_<lý do giữ đơn>`, lý do của chính bước,
 * hoặc loại cảnh báo trễ (`DelayAlertType`).
 */
export const ORDER_PROGRESS_STUCK_LABELS: Readonly<Record<string, string>> = {
  HOLD_CREDIT: "Giữ: công nợ",
  HOLD_PAYMENT: "Giữ: thanh toán",
  HOLD_ADDRESS: "Giữ: địa chỉ",
  HOLD_INVENTORY: "Giữ: thiếu hàng",
  HOLD_CUSTOMER: "Giữ: chờ khách",
  HOLD_FRAUD: "Giữ: nghi gian lận",
  HOLD_OTHER: "Đơn bị giữ",
  HOLD_DELIVERY_FAILED: "Giữ: giao lỗi",
  SHIPPING_WAREHOUSE_NOT_CHOSEN: "Chưa chọn kho",
  PRODUCTION_CLOSED_SHORT: "Sản xuất thiếu",
  DELIVERY_FAILED: "Giao không được",
  DELIVERY_SHORTFALL: "Giao thiếu",
  AT_RISK: "Nguy cơ trễ",
  PRODUCTION_LATE: "Sản xuất trễ",
  PO_NEEDED: "Cần lệnh SX",
  DELIVERY_LATE: "Đợt giao trễ",
};

export const ORDER_PROGRESS_LABELS = {
  tab: "Tiến độ",
  ariaSteps: (batch: string) => `Tiến độ ${batch}`,
  batch: (seq: number) => (seq === 0 ? "Cả đơn" : `Đợt ${seq}`),
  window: "Cửa sổ giao",
  late: "Trễ",
  expected: "Dự kiến",
  /** Lý do vướng mã lạ / `HOLD_` lạ. */
  stuckFallback: "Đang vướng",
  holdFallback: "Đơn bị giữ",
  batchStates: DELIVERY_BATCH_STATE_LABELS as Readonly<Record<string, string>>,
} as const;

/** Chữ chung của ô một bước. */
export const PROGRESS_STEP_LABELS = {
  since: "Từ",
  overdue: "Quá hạn",
  loading: "Đang tải tiến độ…",
  empty: "Chưa có tiến độ",
  loadFailed: "Không tải được tiến độ.",
  forbidden: "Không có quyền xem tiến độ.",
  retry: "Thử lại",
} as const;

/** Lỗi tải tiến độ (LoadErrorState inline). */
export const PROGRESS_LOAD_ERROR_COPY = {
  pageTitle: "Tiến độ",
  notFoundTitle: "Không có tiến độ",
  notFoundDescription: "Không tìm thấy hoặc không thuộc phạm vi của bạn.",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem tiến độ.",
  noReadDescription: "Tài khoản của bạn chưa có quyền xem tiến độ.",
} as const;
