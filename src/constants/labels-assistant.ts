/**
 * Nhãn tiếng Việt của trợ lý AI: mọi enum BE trả về và chữ dùng chung của các khối trợ lý. Chữ riêng của một màn đặt ở
 * file `labels-assistant-<màn>.ts` của màn đó, để các PR song song không sửa chung một file.
 *
 * `title`, `detail`, `nextStep`, `why[]`, `whereToLook[].detail` là câu BE đã dịch: hiện nguyên văn, không có nhãn ở đây.
 */

import type {
  ASSISTANT_PRIORITIES,
  ASSISTANT_SEVERITIES,
  CARTON_OPEN_WORK_KINDS,
  CARTON_TIMELINE_WITHHELD,
  CARTON_WHERE_TO_LOOK,
  DRAFT_SOURCE_KINDS,
  FOLLOW_UP_REASONS,
  MATCH_REASONS,
  NOT_CHECKED_VALUES,
  PRICE_LINE_FLAGS,
  PRICE_BAND_AS_OF,
  PRICE_REFERENCES,
  PRICE_REVIEW_FLAGS,
  REMINDER_TONES,
  TOOL_OUTCOMES,
  WAITING_ON_VALUES,
} from "./assistant";

type LabelsOf<T extends readonly string[]> = Record<T[number], string>;

export const ASSISTANT_SEVERITY_LABELS: LabelsOf<typeof ASSISTANT_SEVERITIES> = {
  INFO: "Thông tin",
  WARN: "Cần xử lý",
  CRITICAL: "Khẩn",
};

/** Ai phải làm tiếp (contract §1.1 `waitingOn`, 7 giá trị). */
export const WAITING_ON_LABELS: LabelsOf<typeof WAITING_ON_VALUES> = {
  CUSTOMER: "Chờ khách",
  SALES: "Chờ Sale",
  ACCOUNTANT: "Chờ Kế toán",
  WAREHOUSE: "Chờ kho",
  PRODUCTION: "Chờ sản xuất",
  CARRIER: "Chờ bên vận chuyển",
  SALES_MANAGER: "Chờ Quản lý bán hàng",
};

/** Phần chưa kiểm được vì thiếu quyền hoặc lỗi (contract §1.1 `notChecked`). */
export const NOT_CHECKED_LABELS: LabelsOf<typeof NOT_CHECKED_VALUES> = {
  HANDOVER: "Bàn giao đợt giao",
  PRODUCTION_ORDERS: "Lệnh sản xuất",
  STOCK_HELD: "Hàng đã giữ",
  INSTALLMENTS: "Số tiền đợt thanh toán",
};

/** Dấu hiệu khớp giao dịch (contract §2.1 `reasons`). */
export const MATCH_REASON_LABELS: LabelsOf<typeof MATCH_REASONS> = {
  CONTRACT_NUMBER_IN_CONTENT: "Nội dung có số hợp đồng",
  ORDER_NUMBER_IN_CONTENT: "Nội dung có mã đơn",
  INSTALLMENT_IN_CONTENT: "Nội dung có số đợt",
  TAX_CODE_IN_CONTENT: "Nội dung có mã số thuế",
  CUSTOMER_NAME_IN_CONTENT: "Nội dung có tên khách",
  AMOUNT_EXACT: "Đúng số tiền",
  AMOUNT_WITHIN_DUE: "Ít hơn số còn phải thu",
  AMOUNT_ABOVE_DUE: "Nhiều hơn số còn phải thu",
  OVERDUE: "Đợt đã quá hạn",
  DUE_SOON: "Đợt sắp tới hạn",
};

export const ASSISTANT_PRIORITY_LABELS: LabelsOf<typeof ASSISTANT_PRIORITIES> = {
  HIGH: "Cao",
  MEDIUM: "Trung bình",
  LOW: "Thấp",
};

/** Vì sao lệnh sản xuất cần đôn đốc (contract §3.3 `reason`). */
export const FOLLOW_UP_REASON_LABELS: LabelsOf<typeof FOLLOW_UP_REASONS> = {
  LATE: "Quá ngày cần hàng",
  PRODUCER_OVERDUE: "Quá ngày nhà sản xuất hẹn",
  AT_RISK: "Hẹn sau ngày cần hàng",
  DUE_SOON: "Sắp tới hạn",
};

export const REMINDER_TONE_LABELS: LabelsOf<typeof REMINDER_TONES> = {
  GENTLE: "Nhẹ nhàng",
  FIRM: "Dứt khoát",
};

/** Cờ từng dòng của soát giá (contract §1.4 `lines[].flags`). */
export const PRICE_LINE_FLAG_LABELS: LabelsOf<typeof PRICE_LINE_FLAGS> = {
  BELOW_FLOOR: "Dưới giá sàn",
  NO_COST: "Chưa có giá vốn",
  BELOW_REFERENCE: "Thấp hơn giá tham chiếu",
  NO_REFERENCE: "Chưa có giá tham chiếu",
  BELOW_LAST_SOLD: "Thấp hơn giá bán gần nhất",
  NOT_PRICED: "Chưa có giá",
  LAST_SOLD_OTHER_PACK: "Lần bán trước khác số thùng",
};

/** Cờ cả báo giá (contract §1.4 `flags`). */
export const PRICE_REVIEW_FLAG_LABELS: LabelsOf<typeof PRICE_REVIEW_FLAGS> = {
  LINES_BELOW_FLOOR: "Có dòng dưới giá sàn",
  LINES_WITHOUT_COST: "Có dòng chưa có giá vốn",
  LINES_BELOW_REFERENCE: "Có dòng thấp hơn giá tham chiếu",
  LINES_WITHOUT_REFERENCE: "Có dòng chưa có giá tham chiếu",
  LINES_BELOW_LAST_SOLD: "Có dòng thấp hơn giá bán gần nhất",
  CREDIT_OVERDUE: "Khách có công nợ quá hạn",
};

export const PRICE_REFERENCE_LABELS: LabelsOf<typeof PRICE_REFERENCES> = {
  SUGGESTED_PRICE: "Giá đề xuất",
  LAST_SOLD: "Giá bán gần nhất",
};

export const PRICE_BAND_AS_OF_LABELS: LabelsOf<typeof PRICE_BAND_AS_OF> = {
  TODAY: "Khung hôm nay",
  AS_SENT: "Khung lúc gửi",
};

/** Chỗ nên tìm thùng (contract §3.2 `whereToLook[].why`). */
export const CARTON_WHERE_LABELS: LabelsOf<typeof CARTON_WHERE_TO_LOOK> = {
  LAST_RECORDED: "Vị trí ghi trên sổ",
  PUTAWAY_TARGET: "Ô được giao khi cất hàng",
  STAGING_AREA: "Khu tập kết của lệnh lấy",
  QUARANTINE: "Khu cách ly",
  NEIGHBOUR_BIN: "Ô bên cạnh",
  RECEIVING_AREA: "Khu nhận hàng",
};

export const CARTON_TIMELINE_WITHHELD_LABELS: LabelsOf<typeof CARTON_TIMELINE_WITHHELD> = {
  BLIND_COUNT: "Một số dòng bị ẩn vì đang kiểm đếm mù",
  NO_PERMISSION: "Bạn không có quyền xem sổ kho của thùng này",
};

export const CARTON_OPEN_WORK_LABELS: LabelsOf<typeof CARTON_OPEN_WORK_KINDS> = {
  PICK_LINE: "Dòng lấy hàng",
  CARTON_CHECK: "Kiểm tra thùng",
  PUTAWAY_TASK: "Nhiệm vụ cất hàng",
  COUNT_LINE: "Dòng kiểm kê",
  ADJUSTMENT: "Phiếu điều chỉnh",
  RETURN_RECEIPT: "Phiếu nhập hàng hoàn",
};

export const DRAFT_SOURCE_LABELS: LabelsOf<typeof DRAFT_SOURCE_KINDS> = {
  ORDER: "Đơn hàng",
  CONTRACT: "Hợp đồng",
  INSTALLMENT: "Đợt thanh toán",
  BANK_TRANSACTION: "Giao dịch ngân hàng",
  QUOTE: "Báo giá",
  CARTON: "Thùng",
  PRODUCTION_ORDER: "Lệnh sản xuất",
  CHAT: "Hội thoại",
  RULE: "Quy tắc nghiệp vụ",
};

export const TOOL_OUTCOME_LABELS: LabelsOf<typeof TOOL_OUTCOMES> = {
  OK: "Đã tra",
  DENIED: "Không có quyền",
  NOT_FOUND: "Không thấy",
  INVALID: "Yêu cầu không hợp lệ",
  FAILED: "Lỗi khi tra",
};

/** Nhãn cho giá trị enum lạ (BE thêm giá trị mới mà FE chưa biết): màn không vỡ. */
export const ASSISTANT_UNKNOWN_LABEL = "Khác";

/** Chữ dùng chung của các khối trợ lý. */
export const ASSISTANT_LABELS = {
  badge: "Trợ lý",
  failedSection: "Không tải được phần này",
  viewAll: "Xem tất cả",
  noLink: "Chưa có màn hình để mở",
  notChecked: (parts: string) => `Chưa kiểm được: ${parts}`,
  draft: {
    title: "Bản nháp của trợ lý",
    notice: "Bản nháp của trợ lý — kiểm trước khi gửi",
    textLabel: "Nội dung nháp",
    sources: "Nguồn",
    unverified: "Mã / số chưa kiểm được trong dữ liệu",
    unverifiedHint:
      "Trợ lý viết các mã / số này nhưng không thấy trong dữ liệu đã tra. Kiểm lại trước khi gửi.",
    copy: "Sao chép",
    copied: "Đã sao chép",
    generate: "Soạn nháp",
    regenerate: "Soạn lại",
    generating: "Đang soạn…",
    close: "Đóng",
    model: (model: string) => `Mô hình: ${model}`,
  },
  disabledTooltip: "Trợ lý đang tắt",
} as const;

/** Câu báo lỗi theo mã BE (kế hoạch v2 §3, bảng "Lỗi"). Mã khác dùng `message` của BE. */
export const ASSISTANT_ERROR_MESSAGES = {
  ASSISTANT_UNAVAILABLE: "Trợ lý đang tắt hoặc tạm không trả lời được. Thử lại sau.",
  ASSISTANT_DISABLED: "Trợ lý đang tắt.",
  ASSISTANT_MISCONFIGURED: "Trợ lý chưa được cấu hình đúng. Báo quản trị hệ thống.",
  ASSISTANT_BUSY: "Trợ lý đang trả lời câu trước. Đợi câu trả lời rồi hỏi tiếp.",
  ASSISTANT_DAILY_LIMIT: "Bạn đã hết lượt hỏi trợ lý hôm nay.",
  ASSISTANT_QUOTA_EXHAUSTED: "Trợ lý đã dùng hết hạn mức của hệ thống. Báo quản trị hệ thống.",
  RATE_LIMITED: "Bạn thao tác quá nhanh. Thử lại sau ít phút.",
  INSTALLMENT_NOT_DUE_SOON: "Đợt này chưa tới hạn trong 7 ngày tới, chưa cần nhắc nợ.",
  INSTALLMENT_NOT_PAYABLE: "Đợt này đã thu đủ hoặc đã huỷ, không cần nhắc nợ.",
  OUT_OF_DATA_SCOPE: "Thùng này thuộc kho bạn không phụ trách.",
  STOCK_PACKAGE_NOT_FOUND: "Không tìm thấy thùng có mã này.",
  WAREHOUSE_NOT_FOUND: "Kho không tồn tại hoặc bạn không được giao kho này.",
  FORBIDDEN: "Bạn không có quyền xem phần này.",
  INVALID_RESPONSE: "Dữ liệu trợ lý trả về không đúng định dạng.",
  GENERIC: "Không tải được dữ liệu của trợ lý.",
} as const;

/** Lỗi kiểm ngay ở FE trước khi gọi BE. */
export const ASSISTANT_VALIDATION_MESSAGES = {
  usageFromAfterTo: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc",
  usageRangeTooLong: "Chỉ xem được tối đa 92 ngày một lần",
  instructionTooLong: "Hướng dẫn tối đa 300 ký tự",
  feedbackTooLong: "Góp ý tối đa 500 ký tự",
} as const;

export const ASSISTANT_TOAST_MESSAGES = {
  copied: "Đã sao chép vào bộ nhớ tạm",
  feedbackSaved: "Đã ghi nhận đánh giá",
} as const;
