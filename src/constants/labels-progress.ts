/**
 * Tiến độ (kế hoạch báo giá 8.1, 8.2; BE `QuoteRequestProgressController`, `OrderProgressController`): chữ trên màn và lý
 * do vướng. Nhãn bước, trạng thái bước và người giữ là của `labels-quote-costing.ts`. Mã nguyên văn BE ở khoá; nhãn 1–3 chữ (ý chủ dự án). Mã lạ → nhãn dự phòng ở
 * chỗ đọc, không hiện mã thô.
 */

import { DELIVERY_BATCH_STATE_LABELS } from "./labels-order-delivery-window";

/** Yêu cầu báo giá. Nhãn bước / trạng thái / người giữ: `labels-quote-costing.ts` (P0). */
export const QUOTE_REQUEST_PROGRESS_LABELS = {
  title: "Tiến độ",
  ariaSteps: "Tiến độ yêu cầu báo giá",
  outcomes: {
    ACCEPTED: "Khách đồng ý",
    CHANGES_REQUESTED: "Khách xin sửa",
  } as Readonly<Record<string, string>>,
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
  PO_NEEDED: "Cần đơn sản xuất",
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
  moreSteps: (count: number) => `+${count} bước`,
  foldSteps: "Thu gọn",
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
