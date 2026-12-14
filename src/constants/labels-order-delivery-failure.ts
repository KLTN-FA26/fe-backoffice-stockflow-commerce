/**
 * Lô hàng hoàn về (WF-05 GH-1, D58; docs 09 §4.3, 17 §4.15 bước 61–67) — BE `DeliveryFailureController` /
 * `DeliveryFailureService` (`feat/wf05-rto-redelivery`).
 *
 * D58 (chốt 01/12): hàng hoàn không do lỗi bên vận chuyển mở ca `OPEN` ngay khi bên vận chuyển báo hoàn (`awaitingReceipt`), đơn tạm giữ
 * (`DELIVERY_FAILED`); kho xác nhận phiếu nhập hàng hoàn chỉ nhập hàng, tiền giữ nguyên, khách có N ngày trả lời. Sale quyết
 * trên CÙNG đơn: giao lại riêng, giao kèm đợt sau, hoặc chấm dứt. `LOST` / `DAMAGED` (lỗi bên vận chuyển) giữ luật cũ: kho nhận hàng là
 * tất toán, ca đóng `closure = RECORDED_ON_RETURN`. Enum lấy nguyên văn từ BE `DeliveryFailureCase.Status`.
 */

import { FAILURE_CASE_ERROR_MESSAGES } from "./labels-order-failure-case";
import { REDELIVERY_ERROR_MESSAGES } from "./labels-order-redelivery";

/** BE `DeliveryFailureCase.Status` — P7 (docs 17 §5.7) thêm `AWAITING_CUSTOMER` "Chờ khách hẹn lại". */
export const DELIVERY_FAILURE_CASE_STATUSES = [
  "OPEN",
  "REDELIVERY",
  "AWAITING_CUSTOMER",
  "REDELIVERED",
  "CANCELLED",
] as const;

/** Ca chưa đóng (BE `Status#isClosed` = false; docs 17 §5.7 — "Chờ khách hẹn lại" chưa đóng, cờ của đợt giữ). */
export const DELIVERY_FAILURE_UNDECIDED_STATUSES = [
  "OPEN",
  "REDELIVERY",
  "AWAITING_CUSTOMER",
] as const;

/** BE `DeliveryFailureCaseResponse.closure` (contract F-4): ai đóng hồ sơ CANCELLED. */
export const DELIVERY_FAILURE_CLOSURES = ["RECORDED_ON_RETURN", "CANCELLED_BY_SALES"] as const;

/** Trạng thái hồ sơ → chuỗi status sẵn có của `StatusDot` (chỉ để lấy tone); nhãn Việt ở `DELIVERY_FAILURE_CASE_LABELS`. */
export const DELIVERY_FAILURE_CASE_STATUS_DISPLAY = {
  OPEN: "On Hold",
  /** Hàng đang trên đường về kho: chưa ai làm được gì, chỉ chờ. */
  AWAITING_RECEIPT: "In Progress",
  /** Bản ghi `OPEN` mà đơn không còn nợ hàng của lô. */
  STRAY: "Returned",
  REDELIVERY: "In Progress",
  AWAITING_CUSTOMER: "On Hold",
  REDELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RECORDED_ON_RETURN: "Returned",
  UNKNOWN: "UNKNOWN",
} as const;

/** Giới hạn ô nhập — BE `DeliveryFailureCaseRequests` / `CancellationFeeRequest`. */
export const DELIVERY_FAILURE_LIMITS = {
  noteMax: 1000,
  feeReasonMax: 500,
  feeDetailMax: 2000,
  /** BE `GET /orders/delivery-failures?limit` — mặc định 50, tối đa 200. */
  listLimit: 200,
} as const;

export const DELIVERY_FAILURE_LABELS = {
  /** Mục menu + tiêu đề (ẩn) của trang (P7: ca giao thất bại — Sale quyết, docs 17 §4.15). */
  title: "Ca giao thất bại",
  subtitle:
    "Các lô bên vận chuyển mang về. Hàng không do lỗi bên vận chuyển chờ Sale quyết: giao lại riêng, giao kèm đợt sau, hoặc chấm dứt phần chưa giao.",
  statusLabels: {
    OPEN: "Chờ Sale quyết định",
    REDELIVERY: "Đang giao lại",
    AWAITING_CUSTOMER: "Chờ khách hẹn lại",
    REDELIVERED: "Đã giao lại",
    /** CANCELLED khi BE chưa trả `closure` (BE cũ) — không đoán ai đóng. */
    CANCELLED: "Đã đóng",
    UNKNOWN: "Không rõ",
  },
  /** CANCELLED theo `closure` (F-4). */
  closureLabels: {
    RECORDED_ON_RETURN: "Đã ghi nhận hàng hoàn về",
    CANCELLED_BY_SALES: "Đã chấm dứt",
  },
  columns: {
    order: "Đơn hàng",
    receipt: "Shipment",
    reason: "Lý do giao thất bại",
    openedAt: "Giao thất bại lần đầu",
    due: "Hạn trả lời",
    mode: "Quyết định",
    fee: "Phí giao lại",
    decidedCause: "Nhóm lỗi",
    status: "Trạng thái",
    actions: "Thao tác",
  },
  emptyAll: {
    title: "Chưa có ca giao thất bại",
    description: "Ca mở ngay khi tài xế ghi shipment giao thất bại.",
  },
  /** Mặc định của hồ sơ Kinh doanh (`status=OPEN`): rỗng nghĩa là không có gì chờ Sale quyết, không phải chưa có lịch sử. */
  emptyAwaiting: {
    title: "Không có giao hàng cần quyết định",
    description:
      "Hồ sơ giao thất bại chờ bạn quyết sẽ hiện ở đây. Chọn trạng thái “Tất cả” để xem lịch sử.",
  },
  loadFailed: "Không tải được danh sách ca giao thất bại.",
  caption: (shown: number) => `${shown} ca`,
  /** Toolbar + lọc trên header cột (data-table-mode-a §2, §4.1). Danh sách tải một lần (≤ `listLimit`). */
  list: {
    search: "Tìm mã đơn, shipment, lý do, ghi chú…",
    columnSearch: (label: string) => `Tìm theo ${label.toLocaleLowerCase("vi")}…`,
    statusFilter: "Trạng thái",
    statusAll: "Tất cả",
    reasonSearch: "Tìm lý do…",
    reasonEmpty: "Không có lý do",
    noMatch: "Không có hồ sơ nào khớp từ khoá hoặc bộ lọc hiện tại.",
    filteredCaption: (shown: number, total: number) => `${shown} / ${total} ca khớp bộ lọc`,
    /** D58: lọc ca quá hạn khách trả lời (`overdue=true`, giữ trên URL cho link từ ô đếm). */
    overdue: "Quá hạn trả lời",
    overdueChip: "Quá hạn",
    overdueOnly: "Chỉ ca quá hạn",
    overdueSearch: "Tìm…",
    scopeTitle: "Phạm vi",
    optionEmpty: "Không có lựa chọn",
    rowActions: (order: string) => `Thao tác — ${order}`,
    openOrder: "Mở đơn hàng",
    feeExcludingVat: (net: string) => `${net} chưa VAT`,
    feeDropped: "Đã bỏ phí",
  },
  /** Máy chủ trả tối đa `listLimit` hồ sơ, cũ nhất trước — chạm trần thì các hồ sơ mới nhất có thể bị thiếu. */
  /** Như trên, kèm tổng thật cùng bộ lọc (BE `GET /orders/delivery-failures/count`, HOP-DONG-API-1 §C-Q Q-7). */
  truncatedOf: (limit: number, total: number) =>
    `Đang hiện ${limit} / ${total} hồ sơ máy chủ trả về; hồ sơ mới hơn có thể chưa hiện. Thu hẹp bộ lọc hoặc mở chi tiết đơn để xem hồ sơ của một đơn.`,
  truncated: (limit: number) =>
    `Đang hiện ${limit} hồ sơ đầu tiên máy chủ trả về; hồ sơ mới hơn có thể chưa hiện. Mở chi tiết đơn để xem hồ sơ của một đơn.`,
  /** Khối "Lô hàng hoàn về" trong chi tiết đơn. */
  section: {
    title: "Lô hàng hoàn về",
    loading: "Đang tải hồ sơ hàng hoàn về…",
    failed: "Không tải được hồ sơ hàng hoàn về của đơn.",
    none: "Đơn chưa có lô hàng hoàn nào.",
    /** Đơn giữ vì giao thất bại, có lô bên vận chuyển báo hoàn mà chưa có ca. */
    uncased:
      "Có lô bên vận chuyển đã báo hoàn nhưng chưa có hồ sơ. Nếu khách đồng ý huỷ, có thể chấm dứt phần chưa giao ngay mà không chờ hàng về.",
    receipt: (number: string) => `Phiếu ${number}`,
    openedAt: (when: string) => `Nhận về lúc ${when}`,
    decidedAt: (when: string) => `Quyết định lúc ${when}`,
    decidedBy: "Người quyết định",
    releasedBy: "Người cho giao lại",
    decisionNote: "Ghi chú quyết định",
    failureNote: "Ghi chú của bên vận chuyển / kho",
    failedTripFee: "Phí giao lại đã thu",
    carrierClaim: "Không thu khách — đòi bên vận chuyển",
    readyForRelease: "Đã giữ đủ hàng — chờ Quản lý kho ra lệnh xuất kho để giao lại",
    units: (units: number, held: number) => `${units} sp về kho · đã giữ lại ${held}`,
    cartons: (count: number) => `${count} thùng`,
  },
  cancel: {
    button: "Chấm dứt phần chưa giao",
    title: "Chấm dứt phần chưa giao",
    description: (orderNumber: string) =>
      `Phần chưa giao của đơn ${orderNumber} bị đóng cùng mọi ca chưa đóng. Không hoàn tác được.`,
    descriptionWithoutCase: (orderNumber: string) =>
      `Hàng chưa về và chưa có hồ sơ nhưng khách đồng ý huỷ: phần chưa giao của đơn ${orderNumber} bị đóng ngay. Không hoàn tác được.`,
    note: "Ghi chú",
    notePlaceholder: "VD: Khách đồng ý huỷ phần chưa giao qua email ngày 02/12",
    feeToggle: "Giữ phí thoả thuận cho hàng đã sản xuất",
    feeHint:
      "Hàng in theo thiết kế của khách mặc định không hoàn tiền. Tiền đã thu trả phí trước; phần thiếu ghi thành khoản phải thu.",
    feeAmount: "Số tiền thoả thuận (VND)",
    feeReason: "Lý do giữ phí",
    feeDetail: "Nội dung đã thoả thuận",
    submit: "Chấm dứt",
    success: "Đã chấm dứt phần chưa giao của đơn",
    failedTitle: "Không chấm dứt được phần chưa giao",
  },
  validation: {
    noteRequired: "Nhập ghi chú quyết định.",
    noteTooLong: `Ghi chú tối đa 1000 ký tự.`,
    feeInvalid: "Phí phải là số nguyên VND lớn hơn 0.",
    feeReasonRequired: "Nhập lý do giữ phí (tối đa 500 ký tự).",
    feeDetailRequired: "Nhập nội dung đã thoả thuận (tối đa 2000 ký tự).",
  },
} as const;

/**
 * Mã lỗi BE của giao thất bại + sửa kết quả giao (`ErrorCode.java`, WF-05) → câu tiếng Việt. Thêm ở đây (không ở
 * `ORDER_ERROR_MESSAGES`) để màn trả hàng / hoá đơn chạy song song không đụng cùng bảng.
 */
export const DELIVERY_FAILURE_ERROR_MESSAGES = {
  ...REDELIVERY_ERROR_MESSAGES,
  ...FAILURE_CASE_ERROR_MESSAGES,
  DELIVERY_FAILURE_CASE_NOT_FOUND:
    "Không tìm thấy hồ sơ giao thất bại này trên đơn. Dữ liệu đã được tải lại.",
  DELIVERY_FAILURE_INVALID_TRANSITION:
    "Hồ sơ không còn ở bước này (đã được quyết định, hoặc đơn không còn nợ hàng của lô này). Dữ liệu đã được tải lại.",
  DELIVERY_FAILURE_REST_NOT_CLOSABLE:
    "Chưa huỷ được phần chưa giao: đơn đang bị giữ vì lý do khác hoặc còn hàng đã đóng gói chưa rời kho. Gỡ giữ / chờ hàng đi trước.",
  ORDER_DELIVERY_FAILURE_USE_DECISION:
    "Đơn đang giữ vì hàng hoàn chờ quyết định; hãy chọn giao lại hoặc chấm dứt trên ca giao thất bại.",
  ORDER_DELIVERY_NOT_CORRECTABLE:
    "Không sửa được kết quả giao này nữa: đơn đã hoàn tất, hoặc lần giao đã ghi công nợ cho khách.",
  ORDER_DELIVERY_HAS_RETURN:
    "Lô này đang có yêu cầu trả hàng (đang mở hoặc đã xử lý) — không sửa thành giao thất bại được.",
  SHIPMENT_STATE_CONFLICT:
    "Lô giao không ở trạng thái cho phép thao tác này (chỉ sửa lô đã giao / giao thất bại). Dữ liệu đã được tải lại.",
  // WF-05 Q-12 (BE-17): đóng phần thất lạc
  ORDER_SHIPMENT_NOT_LOST_CLOSABLE:
    "Không đóng phần thất lạc được cho lô này: chỉ lô giao thất bại do bên vận chuyển báo thất lạc, hàng còn nợ khách, mới đóng theo cách này. Dữ liệu đã được tải lại.",
  ORDER_SHIPMENT_LOSS_EVIDENCE_REQUIRED: "Đính kèm xác nhận thất lạc của bên vận chuyển.",
} as const;

/**
 * "Đóng phần thất lạc" (WF-05 Q-12, BE-17; contract F-5 + PR-0): lô giao thất bại vì bên vận chuyển báo thất lạc (`LOST`) không
 * bao giờ về kho nên không có phiếu nhận hàng hoàn. Sale (quyền `sales-lost-shipment-closures:APPROVE`) đóng phần hàng
 * của lô kèm tệp xác nhận thất lạc của bên vận chuyển; tiền tính như hàng hoàn về (Q-2), NGAY lúc duyệt. Gửi hàng mới = đơn mới.
 */
export const LOST_SHIPMENT_CLOSURE_LABELS = {
  button: "Đóng phần thất lạc",
  title: "Đóng phần thất lạc",
  description: (shipmentLabel: string) =>
    `${shipmentLabel} bị bên vận chuyển báo thất lạc, hoặc bên vận chuyển báo đã hoàn về nhưng hàng không về tới kho. Phần hàng của lô bị đóng khỏi đơn và tiền được tính ngay: trừ đợt của lô này trước, rồi nợ cũ, phần thừa thành số phải hoàn; phần phí vận chuyển tương ứng lô này được miễn. Muốn gửi hàng mới thì tạo đơn mới. Không hoàn tác được.`,
  note: "Ghi chú",
  notePlaceholder: "VD: GHN xác nhận mất kiện ngày 20/11, mã khiếu nại 12345",
  evidence: "Xác nhận thất lạc của bên vận chuyển",
  evidenceHint:
    "Văn bản bên vận chuyển xác nhận kiện thất lạc: PDF, Word, Excel hoặc ảnh JPEG / PNG, tối đa 25 MB.",
  evidenceRequired: "Đính kèm xác nhận thất lạc của bên vận chuyển.",
  noteRequired: "Nhập ghi chú.",
  noteTooLong: "Ghi chú tối đa 1000 ký tự.",
  submit: "Đóng phần thất lạc",
  success: "Đã đóng phần thất lạc của lô",
  failedTitle: "Không đóng được phần thất lạc",
  forbidden:
    "Bạn không có quyền đóng phần thất lạc (sales-lost-shipment-closures:APPROVE). Nhờ người có quyền duyệt.",
} as const;
