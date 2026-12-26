/**
 * Chuyển khoản tự ghi nhận qua SePay (kế hoạch tín dụng 2026-11-26 phần C; BE `BankTransactionController`, PR #490):
 * hàng chờ của Kế toán. File riêng, import thẳng `@/constants/bank-transaction`.
 */

/** Resource `payment-bank-transactions` (BE seed V20270103000100): chỉ Kế toán và Admin. */
export const BANK_TRANSACTION_PERMISSIONS = {
  viewPage: "payment-bank-transactions:VIEW_PAGE",
  read: "payment-bank-transactions:READ",
  update: "payment-bank-transactions:UPDATE",
} as const;

/** BE `BankTransactionStatus` — nguyên văn. */
export const BANK_TRANSACTION_API_STATUSES = [
  "RECEIVED",
  "APPLIED",
  "NEEDS_REVIEW",
  "IGNORED",
] as const;
export type BankTransactionApiStatus = (typeof BANK_TRANSACTION_API_STATUSES)[number];

/** Khoá hiển thị cho status-map (Title Case 1-1 với enum BE). */
export const BANK_TRANSACTION_STATUS_BY_API = {
  RECEIVED: "Received",
  APPLIED: "Applied",
  NEEDS_REVIEW: "Needs Review",
  IGNORED: "Ignored",
  UNKNOWN: "UNKNOWN",
} as const satisfies Record<BankTransactionApiStatus | "UNKNOWN", string>;

/**
 * Chiều giao dịch của BE (`direction`, Sổ dòng tiền 05/12): IN = tiền vào tài khoản, OUT = tiền ra (khớp với ghi nhận hoàn
 * tiền, không bao giờ gán vào đợt). Danh sách gửi `IN` / `OUT` / `ALL`; BE không gửi tham số = `IN`.
 */
export const BANK_TRANSACTION_DIRECTIONS = ["IN", "OUT"] as const;
export type BankTransactionDirection = (typeof BANK_TRANSACTION_DIRECTIONS)[number];
export const BANK_TRANSACTION_LIST_DIRECTIONS = ["IN", "OUT", "ALL"] as const;
export type BankTransactionListDirection = (typeof BANK_TRANSACTION_LIST_DIRECTIONS)[number];
/** Mở danh sách = đúng mặc định hiện tại của BE (chỉ tiền vào). */
export const BANK_TRANSACTION_DEFAULT_DIRECTION: BankTransactionListDirection = "IN";

/** Tab: "Tất cả" mặc định (không gửi `status`; WF05), "Chờ xử lý" chọn thêm. */
export const BANK_TRANSACTION_TABS = ["all", "review"] as const;
export type BankTransactionTab = (typeof BANK_TRANSACTION_TABS)[number];

/** Bản dịch `reviewReason` (handoff C). Mã lạ → câu chung; không bao giờ hiện chữ BE (`reviewNote` tiếng Anh). */
export const BANK_TRANSACTION_REVIEW_REASONS: Readonly<Record<string, string>> = {
  NO_INSTALLMENT_NAMED: "Nội dung không có mã hợp đồng và mã đợt",
  SEVERAL_INSTALLMENTS: "Nội dung nhắc nhiều đợt, hoặc không rõ là hợp đồng nào",
  INSTALLMENT_NOT_FOUND: "Không tìm thấy đợt theo mã trong nội dung",
  NOT_PAYABLE: "Đợt đã trả đủ hoặc đã huỷ, hoặc đơn đã huỷ",
  OVERPAYMENT: "Số tiền lớn hơn số còn phải thu của đợt",
  OTHER_ACCOUNT: "Tiền vào tài khoản khác với tài khoản nhận",
  REFUSED: "Hệ thống không tự lập được phiếu thu, cần gán tay",
  RECEIPT_VOIDED: "Phiếu thu lập từ giao dịch này đã bị huỷ, cần gán lại hoặc bỏ qua",
  // Tiền ra (Sổ dòng tiền): không có ghi nhận hoàn tiền nào khớp mã tham chiếu và số tiền
  NO_REFUND_MATCHED: "Chưa có ghi nhận hoàn tiền khớp mã tham chiếu và số tiền",
};

/** Ghi chú khi gán / lý do bỏ qua ≤ 500 ký tự; tối đa 100 dòng gán (BE `AssignBankTransactionRequest`). */
export const BANK_TRANSACTION_LIMITS = { noteMax: 500, linesMax: 100 } as const;

/**
 * Tài khoản hệ thống "Bank feed (SePay)" (BE `BankFeedUser.ID`, V20270103000100): phiếu thu có `recordedBy` này là phiếu
 * hệ thống tự lập → nhãn "Tự động".
 */
export const BANK_FEED_USER_ID = "0193c000-0000-7000-8000-00000000bf01";

const BASE = "/admin/payment/bank-transactions";

export const BANK_TRANSACTION_ROUTES = {
  list: BASE,
  detail: (id: string) => `${BASE}/${encodeURIComponent(id)}`,
} as const;

export const BANK_TRANSACTION_STORAGE_KEYS = {
  listConfig: "stockflow:admin:payment:bank-transactions:config",
  listColumns: "stockflow:admin:payment:bank-transactions:columns",
} as const;

export const BANK_TRANSACTION_LABELS = {
  navLabel: "Giao dịch ngân hàng",
  pageTitle: "Giao dịch ngân hàng",
  tabs: { review: "Chờ xử lý", all: "Tất cả" } satisfies Record<BankTransactionTab, string>,
  emptyReviewTitle: "Không có giao dịch chờ xử lý",
  emptyReviewDescription: "Chuyển khoản đúng nội dung được hệ thống tự lập phiếu thu.",
  emptyAllTitle: "Chưa có giao dịch ngân hàng",
  emptyAllDescription: "Sẽ có khi ngân hàng báo tiền vào.",
  notFoundTitle: "Không tìm thấy giao dịch ngân hàng",
  notFoundDescription: "Giao dịch không tồn tại hoặc đường dẫn không hợp lệ.",
  forbiddenDescription: "Bạn không có quyền xem giao dịch ngân hàng.",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền đọc giao dịch ngân hàng.",
  automatic: "Tự động",
  /** `reviewReason` lạ (BE thêm mã mới chưa dịch). */
  reviewReasonFallback: "Cần Kế toán xem lại giao dịch",
  rowActions: (amount: string) => `Thao tác với giao dịch ${amount}`,
  viewDetail: "Xem chi tiết",
  assignAction: "Gán vào đợt",
  columnTime: "Thời điểm",
  dateFilterLabel: "thời điểm ngân hàng ghi",
  dateChip: "Ngày giao dịch",
  /** bo-25: lọc đúng số tiền (BE `amount`). */
  amountFilterLabel: "số tiền",
  amountFilterField: "Đúng số tiền",
  amountChip: "Số tiền",
  /** What tells whose money it is: on top of a waiting transaction and of the assign dialog. */
  clue: {
    title: "Nội dung chuyển khoản",
    content: "Nội dung",
    time: "Thời điểm",
    reference: "Mã tham chiếu",
    customer: "Khách gợi ý",
    none: "Chuyển khoản không có nội dung.",
  },
  /** The strip after a decision taken on this page. */
  decided: { assigned: "Đã gán vào đợt và lập phiếu thu.", ignored: "Đã bỏ qua giao dịch." },
  assign: {
    title: "Gán vào đợt thanh toán",
    description: "Hệ thống lập phiếu thu theo mã tham chiếu và ngày của giao dịch.",
    submit: "Gán và lập phiếu thu",
    assigned: (assigned: string, amount: string) => `Đã gán ${assigned} / ${amount}`,
    over: "vượt số tiền của giao dịch",
    searchLabel: "Tìm đợt theo số hợp đồng hoặc số đơn",
    searchPlaceholder: "Tìm theo số hợp đồng hoặc số đơn",
    searchEmpty: "Không có đợt nào khớp số hợp đồng / số đơn đã gõ.",
    amountMatch: "Khớp số tiền",
    /** bo-27: tìm đợt của mọi khách khi chưa chọn khách (`GET /installments?search=`). */
    findLabel: "Tìm đợt theo số hợp đồng, số đơn hoặc tên khách",
    findPlaceholder: "Số hợp đồng, số đơn hoặc tên khách…",
    findHint: "Hoặc chọn khách ở trên để xem mọi đợt của khách.",
    findEmpty: "Không có đợt nào còn phải thu khớp từ khoá này.",
    findError: "Không tìm được đợt.",
    pick: "Chọn",
    pickLabel: (contract: string, seq: number) => `Chọn ${contract} đợt ${seq}`,
  },
  matches: {
    title: "Đợt có thể khớp",
    description: (amount: string) => `Đợt còn phải thu đúng bằng ${amount}`,
    descriptionOfCustomer: (amount: string) =>
      `Đợt của khách gợi ý còn phải thu đúng bằng ${amount}`,
    moreMatches: (shown: number, total: number) =>
      `Hiện ${shown} / ${total} đợt khớp số tiền, hạn sớm nhất trước. Chưa thấy đợt cần gán thì mở "Gán vào đợt" và tìm theo số hợp đồng.`,
    none: "Không có đợt nào còn phải thu đúng bằng số tiền này.",
    noneOwing: "Không có đợt nào đã đến mốc thu khớp số tiền này.",
    loadError: "Không tải được các đợt để gợi ý.",
    retry: "Thử lại",
    assign: "Gắn",
    assignLabel: (contract: string, seq: number) => `Gắn vào ${contract} đợt ${seq}`,
    installment: (seq: number, name: string) => `Đợt ${seq} · ${name}`,
    due: (date: string) => `hạn ${date}`,
  },
  automaticTitle: "Hệ thống tự lập từ chuyển khoản",
  /** K2: tổng các giao dịch khớp bộ lọc (`GET /bank-transactions/summary`, cùng bộ lọc với bảng). */
  summaryCount: (count: number) => `${count} giao dịch`,
  /** Theo chiều của bộ lọc (BE mặc định `IN`): tiền ra không bao giờ cộng vào "Tổng tiền về". */
  summaryTotal: { IN: "Tổng tiền về", OUT: "Tổng tiền ra", ALL: "Tổng cộng" } satisfies Record<
    BankTransactionListDirection,
    string
  >,
  summaryError: "Không tải được tổng.",
  columnCustomer: "Khách hàng",
  /** Khách của giao dịch chưa ghi: hệ thống mới đoán theo nội dung chuyển khoản. */
  customerHint: "gợi ý",
  sepayId: "Mã SePay",
  source: "Nguồn",
  sources: { WEBHOOK: "Tự động", CATCH_UP: "Đối soát bù" } as Record<string, string>,
  /** K2: giao dịch đã ghi vào đâu — khách, đợt, hợp đồng, đơn, phiếu thu (số phiếu, không phải mã ngân hàng). */
  postedTo: {
    title: "Ghi vào",
    customer: "Khách hàng",
    installment: "Đợt",
    contract: "Hợp đồng",
    order: "Đơn hàng",
    receipt: "Phiếu thu",
    recordedBy: "Người ghi",
    installmentLabel: (seq: number, name: string | null | undefined) =>
      name ? `Đợt ${seq} · ${name}` : `Đợt ${seq}`,
  },
  /** Every fact the bank sent about the transfer, and what became of it. */
  facts: {
    title: "Giao dịch",
    amount: "Số tiền",
    time: "Thời điểm ngân hàng ghi",
    account: "Tài khoản nhận",
    reference: "Mã tham chiếu ngân hàng",
    paymentCode: "Mã thanh toán",
    receivedAt: "Nhận lúc",
    result: "Kết quả",
    handledBy: "Người xử lý",
    handledAt: "Lúc",
    ignoreReason: "Lý do bỏ qua",
  },
  /** Dữ liệu SePay gửi về (duyệt 05/12): đủ các trường và JSON gốc, thu gọn mặc định. */
  sepay: {
    title: "Dữ liệu SePay",
    providerId: "Mã SePay",
    gateway: "Ngân hàng",
    rawToggle: "Xem dữ liệu gốc",
    rawClose: "Ẩn dữ liệu gốc",
    rawLabel: "Dữ liệu gốc SePay gửi",
    noRaw: "Chưa có dữ liệu gốc.",
  },
  /** Chiều giao dịch (Sổ dòng tiền 05/12): lọc ở danh sách, hiện ở chi tiết. */
  direction: {
    column: "Chiều",
    filterLabel: "chiều giao dịch",
    chip: "Chiều",
    searchPlaceholder: "Tìm chiều giao dịch…",
    emptyOption: "Không có lựa chọn nào",
    labels: { IN: "Tiền vào", OUT: "Tiền ra", ALL: "Tất cả" } satisfies Record<
      BankTransactionListDirection,
      string
    >,
    balanceAfter: "Số dư sau giao dịch",
    refund: "Ghi nhận hoàn tiền",
    refundOpen: "Mở trang Hoàn tiền",
    /** Tiền ra không gán vào đợt: trạng thái đọc theo nghĩa hoàn tiền. */
    outStatus: {
      RECEIVED: "Đang xử lý",
      APPLIED: "Khớp hoàn tiền",
      NEEDS_REVIEW: "Chưa khớp hoàn tiền",
      IGNORED: "Đã bỏ qua",
      UNKNOWN: "Không rõ",
    } satisfies Record<BankTransactionApiStatus | "UNKNOWN", string>,
  },
  /** Chip lọc nhiều trạng thái (`?status=RECEIVED,NEEDS_REVIEW` — "Đã nhận, chưa khớp đợt" của màn tài chính). */
  statusChipSeparator: ", ",
} as const;
