/**
 * Câu tiếng Việt của gộp vào báo giá và báo giá bổ sung (flow audit 2026-12-03 §4, §6). Câu lỗi lấy nguyên văn
 * `messages_vi.properties` của BE — chỉ là dự phòng khi BE không kèm câu tiếng Việt.
 */

import type {
  ContractContentMismatch,
  QuoteMergeState,
  SupplementLineReason,
  SupplementRefusalReason,
  SupplementRowRole,
} from "./quote-amendments";

const cartons = (count: number) => `${count.toLocaleString("vi-VN")} thùng`;

export const QUOTE_MERGE_LABELS = {
  title: (count: number) =>
    count > 1 ? `${count} yêu cầu gộp của khách đang chờ` : "Yêu cầu gộp của khách đang chờ",
  ask: (designs: string, totalCartons: number) =>
    `Khách muốn thêm: ${designs} · ${cartons(totalCartons)}`,
  line: (design: string, count: number) => `${design} (${cartons(count)})`,
  onExisting: {
    REPLACE: (now: number | null) =>
      now == null ? "thay số thùng đang có" : `thay ${cartons(now)} đang có`,
    ADD: (now: number | null) =>
      now == null ? "cộng vào dòng đang có" : `cộng vào ${cartons(now)} đang có`,
  },
  desiredDate: (date: string) => `Muốn giao ${date}`,
  absorb: "Thêm vào báo giá",
  /** Q7 (owner 2026-12-04): a merge ask waits → no sending, no price approval until Sales answer it. */
  blocksQuote: "Khách đang xin gộp thêm hàng vào báo giá này — trả lời yêu cầu gộp trước",
  openAsk: "Xem yêu cầu gộp",
  openBaseAsk: (baseNumber: string) => `Yêu cầu gộp trên ${baseNumber}`,
  /** Badge of the price review list: how many merge asks wait on the quote. */
  pendingBadge: (count: number) => (count > 1 ? `${count} yêu cầu gộp chờ` : "Có yêu cầu gộp chờ"),
  /** Flow audit round 2 BO (c): the quote statuses whose "Thêm vào báo giá" BE refuses — what Sales does first. */
  absorbBlocked: {
    SENT: "Báo giá đã gửi khách: thu hồi báo giá trước rồi thêm.",
    ACCEPTED: "Khách đã chấp nhận báo giá: tạo đơn trước, rồi thêm bằng báo giá bổ sung.",
    EXPIRED: "Báo giá đã hết hạn: không nhận thêm sản phẩm.",
    CANCELLED: "Báo giá đã huỷ: không nhận thêm sản phẩm.",
  } as Readonly<Record<string, string>>,
  absorbUnavailable: "Báo giá này hiện không nhận thêm sản phẩm.",
  decline: "Từ chối",
  absorbed: "Đã thêm yêu cầu của khách vào báo giá.",
  absorbedIntoSupplement: (number: string) =>
    `Đã thêm yêu cầu của khách vào báo giá bổ sung ${number}.`,
  declined: "Đã từ chối yêu cầu gộp.",
  declineTitle: "Từ chối yêu cầu gộp?",
  declineDescription:
    "Khách đọc được lý do bạn ghi. Yêu cầu không vào báo giá này; khách có thể gửi yêu cầu báo giá riêng.",
  declineReason: "Lý do từ chối",
  declineConfirm: "Từ chối yêu cầu",
  reasonRequired: "Nhập lý do từ chối",
  reasonMax: (max: number) => `Lý do tối đa ${max} ký tự`,
} as const;

/** Trạng thái gộp trên hộp thư yêu cầu báo giá và chi tiết yêu cầu. */
export const QUOTE_MERGE_STATE_LABELS = {
  states: {
    PENDING: (quote: string) => `Chờ gộp vào ${quote}`,
    ABSORBED: (quote: string) => `Đã gộp vào ${quote}`,
    DECLINED: (quote: string) => `Bị từ chối gộp vào ${quote}`,
    WITHDRAWN: (quote: string) => `Khách đã rút yêu cầu gộp vào ${quote}`,
  } satisfies Record<QuoteMergeState, (quote: string) => string>,
  declineReason: (reason: string) => `Lý do: ${reason}`,
  createQuoteBlocked: "Yêu cầu này xin gộp vào một báo giá: hãy gộp hoặc từ chối ở báo giá đó.",
  closeBlocked:
    "Yêu cầu đang chờ gộp vào một báo giá: không đóng được. Hãy từ chối yêu cầu gộp ở báo giá đó (kèm lý do cho khách).",
  openQuote: "Mở báo giá",
} as const;

export const QUOTE_SUPPLEMENT_LABELS = {
  action: "Lập báo giá bổ sung",
  openExisting: (number: string) => `Mở ${number}`,
  opened: (number: string) => `Đã mở báo giá bổ sung ${number}.`,
  noProject: "Báo giá cũ (lập trước khi có dự án) không nhận báo giá bổ sung.",
  badge: "Bổ sung",
  baseOf: (number: string) => `gốc ${number}`,
  panelTitle: (number: string | null) =>
    number ? `Báo giá bổ sung cho đơn — gốc ${number}` : "Báo giá bổ sung cho đơn",
  amendsOrder: (number: string) => `Sửa đơn ${number}`,
  panelHint:
    "Khách chấp nhận thì báo giá bổ sung tự áp vào đơn: dòng đổi / thêm / bỏ như dưới đây, hợp đồng phải cập nhật lại lịch giao và đợt thanh toán.",
  roles: {
    KEEP: "Giữ",
    CHANGE: "Đổi",
    ADD: "Thêm",
    REMOVE: "Bỏ",
  } satisfies Record<SupplementRowRole, string>,
  columns: {
    role: "Thay đổi",
    sku: "SKU",
    cartons: "Số thùng",
    unitPrice: "Đơn giá",
  },
  arrow: "→",
  orderTotal: "Tổng đơn",
  shippingFee: "Phí vận chuyển",
  plateFeeRemoved: "bỏ phí khuôn",
  addSku: "Thêm SKU",
  remove: "Bỏ dòng",
  restore: "Giữ lại",
  removedTitle: "Dòng bỏ khỏi đơn khi khách chấp nhận",
  removedLine: (sku: string, cartons: string, price: string) =>
    `${sku} · ${cartons} thùng · ${price}/cái`,
  lineBefore: (cartons: string, price: string) => `Trên đơn: ${cartons} thùng · ${price}/cái`,
  totalsBeforeTitle: "Đơn trước bổ sung",
  totalsAfterHint: "Sau bổ sung: xem tạm tính bên dưới.",
  editorHint:
    "Mọi dòng của đơn đều ở đây: đổi số thùng hoặc giá để đổi dòng, bỏ dòng (giữ lại được), hoặc thêm SKU mới của dự án.",
  amendmentsTitle: "Báo giá bổ sung đã áp vào đơn",
  amendmentRow: (number: string, revision: number | null) =>
    revision == null ? number : `${number} · hợp đồng bản ${revision}`,
  refusals: {
    QUOTE_NOT_CONVERTED: "Báo giá chưa thành đơn: báo giá bổ sung chỉ sửa đơn đã lập từ báo giá.",
    ORDER_NOT_DRAFT: "Đơn đã qua bước hợp đồng: không sửa bằng báo giá bổ sung được nữa.",
    ORDER_CANCELLED: "Đơn đã huỷ: không lập báo giá bổ sung được.",
    CONTRACT_CUSTOMER_SIGNED: "Khách đã ký hợp đồng của đơn: thay đổi bây giờ là một đơn mới.",
    CONTRACT_SIGNED: "Hợp đồng của đơn đã ký: thay đổi bây giờ là một đơn mới.",
    ORDER_WITHOUT_SHIPPING_PLAN:
      "Đơn có dòng thiếu số thùng hoặc phụ phí vận chuyển: báo giá bổ sung không tính lại phí vận chuyển được.",
  } satisfies Record<SupplementRefusalReason, string>,
  lineReasons: {
    USE_CHANGE: "SKU này đã có trên đơn: hãy đổi dòng đó thay vì thêm mới.",
    CHANGE_AND_REMOVE: "Một dòng chỉ được đổi hoặc bỏ, không cả hai.",
    NOT_ON_ORDER: "Đây không phải dòng của đơn.",
    SKU_OF_OTHER_LINE: "Dòng này trỏ tới dòng đơn của SKU khác, hoặc dòng đã được chọn.",
  } satisfies Record<SupplementLineReason, string>,
} as const;

/** Hợp đồng của đơn có báo giá bổ sung đang mở, hoặc lệch với đơn sau bổ sung. */
export const CONTRACT_AMENDMENT_LABELS = {
  supplementOpen: (number: string) =>
    `Đang có báo giá bổ sung ${number} — chưa gửi / ký được hợp đồng. Khách trả lời, hoặc Sale huỷ báo giá bổ sung, trước.`,
  openSupplement: "Mở báo giá bổ sung",
  stale: (reasons: string) =>
    `Hợp đồng lệch với đơn sau bổ sung: ${reasons} — sửa lịch giao và đợt thanh toán rồi gửi lại.`,
  mismatches: {
    UNSCHEDULED_LINES: "lịch giao chưa khớp số thùng của đơn",
    PLAN_TOTAL_MISMATCH: "tổng các đợt thanh toán khác tổng đơn",
  } satisfies Record<ContractContentMismatch, string>,
  unknownMismatch: "nội dung hợp đồng cần kiểm tra lại",
  revisionCause: "Báo giá bổ sung",
  revisionBy: (number: string) => `Sửa theo báo giá bổ sung ${number}`,
  stepSupplement: (number: string) => `Chờ báo giá bổ sung ${number} xong`,
  stepStale: "Cập nhật lịch giao / đợt thanh toán",
} as const;

/** Dự phòng theo mã (BE `messages_vi.properties`, flow audit 2026-12-03 §4, §6). */
/**
 * 409 on the customer's signing paths while a supplementary quote for the order is being prepared: the contract is
 * signed once the supplement is done (BE `error.CONTRACT_SUPPLEMENT_IN_PREPARATION`).
 */
export const CONTRACT_SUPPLEMENT_IN_PREPARATION_MESSAGE =
  "Đơn đang có báo giá bổ sung chưa xong: gửi báo giá bổ sung cho khách (hoặc huỷ nó); khách ký hợp đồng sau khi điều chỉnh xong.";

export const QUOTE_AMENDMENT_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  QUOTE_MERGE_TARGET_INVALID: "Báo giá này hiện không nhận thêm sản phẩm",
  QUOTE_MERGE_TARGET_CHANGED: "Báo giá vừa thay đổi, hãy tải lại rồi chọn lại",
  QUOTE_MERGE_ASK_NOT_PENDING: "Yêu cầu gộp này không còn chờ xử lý",
  /** 409 on send (BE `QuoteService.send`, `details.pendingMergeAsks`): a customer merge ask waits on this quote. */
  QUOTE_MERGE_ASK_PENDING:
    "Khách đang có yêu cầu gộp chờ trên báo giá này: thêm vào báo giá hoặc từ chối (kèm lý do) trước khi gửi hoặc duyệt giá.",
  /** 409 on closing a quote request whose merge into a quote is still asked (BE `refusal.design.closeMergePending`). */
  QUOTE_REQUEST_MERGE_PENDING:
    "Yêu cầu này đang chờ gộp vào báo giá: thêm vào báo giá hoặc từ chối gộp kèm lý do, thay vì đóng yêu cầu.",
  CONTRACT_SUPPLEMENT_IN_PREPARATION: CONTRACT_SUPPLEMENT_IN_PREPARATION_MESSAGE,
  QUOTE_MERGE_CONVERT_FIRST:
    "Khách đã chấp nhận báo giá: tạo đơn trước, rồi thêm sản phẩm bằng báo giá bổ sung",
  QUOTE_LEGACY_NO_MERGE: "Báo giá cũ (lập trước khi có dự án) không nhận gộp hay bổ sung",
  QUOTE_SUPPLEMENT_NOT_ALLOWED: "Đơn không còn sửa được bằng báo giá bổ sung",
  QUOTE_SUPPLEMENT_EMPTY: "Báo giá bổ sung phải thay đổi ít nhất một dòng",
  QUOTE_SUPPLEMENT_EMPTIES_ORDER: "Báo giá bổ sung không được bỏ hết dòng; hãy huỷ đơn",
  QUOTE_SUPPLEMENT_LINE_INVALID: "Dòng này không thêm, đổi hay bỏ theo cách này được",
  QUOTE_SUPPLEMENT_NOT_CONVERTIBLE: "Báo giá bổ sung tự áp vào đơn khi khách chấp nhận",
  CONTRACT_SUPPLEMENT_OPEN: "Đơn đang có báo giá bổ sung chưa xong: xử lý trước",
  CONTRACT_CONTENT_STALE: "Đơn đã thay đổi: cập nhật lịch giao và lịch thanh toán trước khi gửi",
};

/** `QUOTE_MERGE_TARGET_INVALID.details.reason` → câu cụ thể; lý do lạ (một trạng thái) dùng câu chung của mã. */
/** `details.pendingMergeAsks` of QUOTE_MERGE_ASK_PENDING, appended to the sentence so Sales know how many to answer. */
export const pendingMergeAsksSuffix = (count: number) => ` (${count} yêu cầu gộp đang chờ)`;

export const QUOTE_MERGE_TARGET_REASONS: Readonly<Record<string, string>> = {
  EXPIRED: "Báo giá đã hết hạn: không nhận thêm sản phẩm.",
  CANCELLED: "Báo giá đã huỷ: không nhận thêm sản phẩm.",
  SENT: "Báo giá đã gửi khách: thu hồi báo giá trước rồi thêm.",
  ACCEPTED: "Khách đã chấp nhận báo giá: tạo đơn trước, rồi thêm sản phẩm bằng báo giá bổ sung.",
  ACCEPTED_CONVERT_FIRST:
    "Khách đã chấp nhận báo giá: tạo đơn trước, rồi thêm sản phẩm bằng báo giá bổ sung.",
  CUSTOMER_SIGNED: "Khách đã ký hợp đồng của đơn: thay đổi bây giờ là một đơn mới.",
  SIGNED: "Hợp đồng của đơn đã ký: thay đổi bây giờ là một đơn mới.",
  ORDER_NOT_DRAFT: "Đơn đã qua bước hợp đồng: không nhận thêm sản phẩm.",
  ORDER_CANCELLED: "Đơn đã huỷ: không nhận thêm sản phẩm.",
  LEGACY: "Báo giá cũ (lập trước khi có dự án) không nhận gộp.",
  OTHER_ADDRESS: "Yêu cầu giao tới địa chỉ khác với báo giá: không gộp được.",
  SUPPLEMENT: "Đây là báo giá bổ sung: hãy gộp vào báo giá gốc của nó.",
  SUPPLEMENT_REQUIRED: "Báo giá đã thành đơn: sản phẩm thêm vào qua báo giá bổ sung của đơn.",
};
