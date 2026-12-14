/**
 * Ca giao thất bại — Sale quyết (P7, docs 17 §4.15 bước 61–67, §5.7; GT-1, GT-3 … GT-9, GT-30). Thay hộp thoại D58 (giao
 * lại / rút / chấm dứt riêng lẻ) bằng một lệnh `POST /orders/{id}/delivery-failures/{caseId}/decisions`. Enum lấy nguyên
 * văn từ hợp đồng API P7 (`DecisionRequest`, `FailureCaseResponse`).
 */

import { SHORTFALL_MAKE_UP_ERROR_MESSAGES } from "./labels-order-shortfall";

/** Nhóm lỗi Sale ghi (GT-1) — chỉ hai nhóm với khách: do khách / do bên bán (gồm xe, tài xế của công ty). */
export const FAILURE_FAULT_GROUPS = ["CUSTOMER", "SELLER"] as const;

/** Năm quyết định (docs 17 §4.15 bước 64, GT-6, GT-7). */
export const FAILURE_DECISIONS = [
  "REDELIVER_SEPARATE",
  "REDELIVER_WITH_NEXT_BATCH",
  "REDELIVER_NEW_ADDRESS",
  "HOLD_FOR_CUSTOMER",
  "TERMINATE",
] as const;

/** Quyết định giao lại (1 / 2 / 3) — chỉ khi hàng hoàn đã nhập kho (`goodsBack`). */
export const FAILURE_REDELIVERY_DECISIONS = [
  "REDELIVER_SEPARATE",
  "REDELIVER_WITH_NEXT_BATCH",
  "REDELIVER_NEW_ADDRESS",
] as const;

/** Chỉ ghi được khi lỗi do khách (giữ hàng chờ khách — LTM 2005 Đ50, Đ56; chấm dứt — docs 17 §4.15 bước 64). */
export const FAILURE_CUSTOMER_ONLY_DECISIONS = ["HOLD_FOR_CUSTOMER", "TERMINATE"] as const;

/** Lý do đóng ca (hợp đồng API P7 `closedReason`, có thể thêm giá trị — đọc dễ dãi). */
export const FAILURE_CASE_CLOSED_REASONS = ["REDELIVERED", "TERMINATED"] as const;

/** Giới hạn ô nhập — `DecisionRequest`. */
export const FAILURE_CASE_LIMITS = {
  basisNoteMax: 1000,
  withdrawReasonMax: 1000,
  feeMaxDigits: 15,
} as const;

export const FAILURE_CASE_LABELS = {
  section: {
    title: "Ca giao thất bại",
    loading: "Đang tải ca giao thất bại…",
    failed: "Không tải được ca giao thất bại của đơn.",
    none: "Đơn chưa có ca giao thất bại.",
    shipment: (code: string) => `Shipment ${code}`,
    batch: (seq: number) => `Đợt ${seq}`,
    legacy: "Ca theo luật cũ — chỉ xem",
  },
  statuses: {
    OPEN: "Chờ Sale quyết định",
    REDELIVERY: "Đang giao lại",
    AWAITING_CUSTOMER: "Chờ khách hẹn lại",
    REDELIVERED: "Đã giao lại",
    CANCELLED: "Đã chấm dứt",
    UNKNOWN: "Không rõ",
  },
  facts: {
    reason: "Lý do tài xế ghi",
    note: "Ghi chú của tài xế",
    firstFailedOn: "Giao thất bại lần đầu",
    replyDueOn: "Hạn khách trả lời",
    faultGroup: "Nhóm lỗi",
    goods: "Hàng hoàn",
    goodsBack: "Đã nhập kho",
    goodsOnTheWay: "Đang theo xe về kho",
    closedReason: "Kết thúc",
  },
  overdue: "Quá hạn trả lời",
  overdueHint: "Đã quá hạn khách trả lời — hệ thống chỉ nhắc, không tự chấm dứt.",
  closedReasons: {
    REDELIVERED: "Đã giao lại",
    TERMINATED: "Đã chấm dứt",
  } as Readonly<Record<string, string>>,
  faultGroups: {
    CUSTOMER: "Do khách",
    SELLER: "Do bên bán",
  },
  faultGroupHints: {
    CUSTOMER:
      "Khách vắng / từ chối dù đã hẹn, địa chỉ sai do khách, không có người nhận, từ chối cả shipment vì lý do ngoài tiêu chí.",
    SELLER:
      "Xe hỏng, tới trễ giờ đã hẹn, sai hàng, mất / hư trên đường — kể cả xe và tài xế của công ty.",
  },
  decisions: {
    REDELIVER_SEPARATE: "Giao lại riêng",
    REDELIVER_WITH_NEXT_BATCH: "Giao kèm đợt sau",
    REDELIVER_NEW_ADDRESS: "Giao lại tới địa chỉ mới",
    HOLD_FOR_CUSTOMER: "Giữ hàng chờ khách nhận",
    TERMINATE: "Chấm dứt",
  },
  decisionHints: {
    REDELIVER_SEPARATE:
      "Shipment mới cùng đợt cho số thùng giao thất bại; đi lại release → lấy hàng → kiểm thùng → xếp xe → bàn giao.",
    REDELIVER_WITH_NEXT_BATCH:
      "Hàng giao lại vẫn là shipment của đợt cũ, release cùng lần release của đợt sau (cùng kho xuất, cùng địa chỉ).",
    REDELIVER_NEW_ADDRESS: "Giao lại theo phụ lục đổi địa chỉ đã có hiệu lực.",
    HOLD_FOR_CUSTOMER:
      "Hàng giữ ở kho xuất cho đơn; đợt thanh toán gắn đợt giao đến hạn từ hôm nay. Khách hẹn lại thì ghi quyết định giao lại.",
    TERMINATE:
      "Đóng toàn bộ phần chưa giao của đơn như đóng phần còn lại; hàng hoàn thành tồn tự do của SKU riêng của khách.",
  },
  decisionWith: (label: string, seq: number | null) =>
    seq === null ? label : `${label} (đợt ${seq})`,
  terminationBases: {
    AGREED: "Thoả thuận với khách",
    NOTICE: "Thông báo chấm dứt (sau hạn trả lời)",
  },
  dialog: {
    open: "Ghi quyết định",
    title: (shipment: string) => `Ghi quyết định — ${shipment}`,
    description:
      "Liên hệ khách trước, rồi ghi nhóm lỗi, căn cứ và một quyết định. Khách chỉ thấy cách giao lại và phí trên thẻ chat, không thấy ghi chú căn cứ.",
    faultGroup: "Nhóm lỗi",
    basisNote: "Ghi chú căn cứ",
    basisPlaceholder: "VD: Gọi khách 9h ngày 12/12, khách xác nhận vắng nhà dù đã hẹn",
    decision: "Quyết định",
    decisionPlaceholder: "Chọn quyết định",
    nextBatch: "Đợt giao kèm",
    nextBatchPlaceholder: "Chọn đợt sau chưa release",
    nextBatchOption: (seq: number) => `Đợt ${seq}`,
    amendment: "Phụ lục đổi địa chỉ",
    amendmentPlaceholder: "Chọn phụ lục đã có hiệu lực",
    noAmendment:
      "Đơn chưa có phụ lục đổi địa chỉ giao nào có hiệu lực. Đổi địa chỉ giao trên đơn (có bằng chứng khách đồng ý) trước.",
    terminationBasis: "Căn cứ chấm dứt",
    noticeLocked: "Chỉ chấm dứt bằng thông báo khi đã quá hạn khách trả lời.",
    redeliveryFee: "Phí giao lại (VND, chưa thuế GTGT)",
    redeliveryFeeHint:
      "Phí dịch vụ đến hạn ngay khi ghi quyết định; không vượt chi phí phát sinh. Giảm được sau khi ghi.",
    feeLockedSeller: "Lỗi do bên bán — phí bằng 0.",
    feeLockedNoClause: "Hợp đồng không có điều khoản giao thất bại — phí bằng 0.",
    cancellationFee: "Phí huỷ (VND)",
    cancellationFeeHint:
      "Theo điều khoản huỷ của hợp đồng; 0 được. Trừ vào tiền khách đã trả, thừa thì khách chọn hoàn hoặc khoản trừ.",
    feeBearer: "Bên chịu phí",
    goodsNotBack: "Hàng hoàn chưa nhập kho — lúc này chỉ chấm dứt được (khi lỗi do khách).",
    noDecision: "Không có quyết định nào ghi được với nhóm lỗi này lúc này.",
    submit: "Ghi quyết định",
    success: "Đã ghi quyết định cho ca giao thất bại",
    failedTitle: "Không ghi được quyết định",
    forbidden: "Bạn không có quyền ghi quyết định cho ca giao thất bại.",
  },
  history: {
    title: "Lịch sử quyết định",
    empty: "Chưa có quyết định nào.",
    seq: (seq: number) => `#${seq}`,
    decidedBy: (who: string, onBehalf: boolean) => (onBehalf ? `${who} (làm hộ)` : who),
    fee: (amount: string, tax: string | null) => (tax ? `${amount} + thuế ${tax}` : amount),
    feeLabel: "Phí giao lại",
    feeInstallment: "Xem khoản thu",
    redeliveryShipment: (code: string) => `Shipment giao lại ${code}`,
    withdrawn: (when: string) => `Đã rút lúc ${when}`,
    withdrawnReason: "Lý do rút",
  },
  withdraw: {
    button: "Rút quyết định",
    title: "Rút quyết định",
    description:
      "Chỉ rút được trước khi kho release shipment giao lại. Ca về “Chờ Sale quyết định”.",
    /** GT-44 (hợp đồng API P8 §L2): rút quyết định có phí → huỷ khoản phí giao lại của quyết định đó. */
    feeCancelled: (fee: string) =>
      `Phí giao lại ${fee} của quyết định này sẽ bị huỷ — khách không còn nợ khoản này.`,
    feePaidBecomesPayable:
      "Phần khách đã trả của khoản phí (nếu có) thành số tiền phải trả khách: Sale ghi khách chọn hoàn hoặc giữ làm khoản trừ, Kế toán hoàn như thường.",
    reason: "Lý do rút",
    reasonPlaceholder: "VD: Khách đổi ý, hẹn lại tuần sau",
    submit: "Rút quyết định",
    success: "Đã rút quyết định",
    failedTitle: "Không rút được quyết định",
  },
  validation: {
    faultGroupRequired: "Chọn nhóm lỗi.",
    basisRequired: "Nhập ghi chú căn cứ.",
    basisTooLong: "Ghi chú căn cứ tối đa 1000 ký tự.",
    decisionRequired: "Chọn quyết định.",
    decisionNotAllowed: "Quyết định này không ghi được với nhóm lỗi / tình trạng hàng hiện tại.",
    nextBatchRequired: "Chọn đợt giao kèm.",
    amendmentRequired: "Chọn phụ lục đổi địa chỉ đã có hiệu lực.",
    basisChoiceRequired: "Chọn căn cứ chấm dứt.",
    noticeTooEarly: "Chưa quá hạn khách trả lời — chỉ chấm dứt theo thoả thuận.",
    feeInvalid: "Nhập số nguyên VND ≥ 0.",
    feeRequired: "Nhập phí giao lại (0 được).",
    feeMustBeZero: "Phí phải bằng 0 khi lỗi do bên bán hoặc hợp đồng không có điều khoản.",
    feeBearerRequired: "Chọn bên chịu phí huỷ.",
    reasonRequired: "Nhập lý do rút.",
    reasonTooLong: "Lý do tối đa 1000 ký tự.",
  },
} as const;

/** Mã lỗi mới của hợp đồng API P7 (ca giao thất bại) → câu tiếng Việt. Gộp vào `DELIVERY_FAILURE_ERROR_MESSAGES`. */
export const FAILURE_CASE_ERROR_MESSAGES = {
  // P7c: chấm dứt khi giao bù của đơn đang trên đường (SHORTFALL_MAKE_UP_ON_ITS_WAY)
  ...SHORTFALL_MAKE_UP_ERROR_MESSAGES,
  DELIVERY_FAILURE_DECISION_NOT_ALLOWED:
    "Quyết định này không ghi được lúc này (nhóm lỗi, tình trạng hàng hoàn hoặc đợt sau đã đổi). Dữ liệu đã được tải lại.",
  DELIVERY_FAILURE_NOTICE_TOO_EARLY:
    "Chưa quá hạn khách trả lời — chỉ chấm dứt theo thoả thuận với khách.",
  DELIVERY_FAILURE_ALREADY_RELEASED:
    "Kho đã release shipment giao lại — không rút được quyết định nữa. Dữ liệu đã được tải lại.",
} as const;
