/**
 * Nhãn Phần 8 của màn thanh toán (hợp đồng API P8; docs 15 §4.2 bước 6c, §4.4 bước 13a, §4.5, §5.2, §5.6, BR-34 – BR-39,
 * TT-1, TT-6, TT-10 – TT-12, TT-15, TT-18, TT-19): đợt tách đợt gốc / "phần còn lại", số tiền phải trả khách và lựa chọn
 * hoàn / khoản trừ, khoản trừ của khách, phiếu thu đối trừ, cột "Khoản trừ còn lại" của công nợ.
 */

import type { CustomerCreditStatus, PayableSourceLabel } from "./payment";

const UNKNOWN_LABEL = "Không rõ";

/** Đợt tách khi giao có ngoại lệ (BR-38, TT-10, TT-21) và đợt đến hạn vì giữ hàng chờ khách (BR-34, TT-6). */
export const INSTALLMENT_SPLIT_LABELS = {
  splitLabel: "Tách đợt",
  originalChip: "Đợt gốc",
  originalHint:
    "Đã tách theo số thùng khách nhận ở lần giao có ngoại lệ; phần của thùng chưa giao nằm ở đợt “phần còn lại”.",
  remainderChip: (seq: number) => `Phần còn lại của đợt ${seq}`,
  /** "Đợt 2 — phần còn lại" khi BE không gửi tên. */
  remainderTitle: (seq: number) => `Đợt ${seq} — phần còn lại`,
  remainderRef: (seq: number) => `phần còn lại của đợt ${seq}`,
  /** Đợt con chưa có hạn: chờ đợt giao thành đã giao (giao bù / bớt). */
  remainderNoDue: (batchSeq: number | null) =>
    batchSeq === null
      ? "Chưa có hạn — chờ giao bù"
      : `Chưa có hạn — chờ giao bù đợt giao ${batchSeq}`,
  remainderHint:
    "Đợt “phần còn lại” chưa có hạn trả cho tới khi đợt giao được giao đủ (giao bù, hoặc bớt phần thiếu). Khi đó hạn trả = ngày giao đủ + cùng số ngày của đợt gốc.",
  holdForCustomer: "Đến hạn từ ngày Sale quyết giữ hàng chờ khách",
  holdForCustomerHint:
    "Sale quyết giữ hàng chờ khách sau lần giao thất bại: đợt đến hạn từ ngày quyết, giao lại sau đó không dời hạn.",
  /** Hợp đồng: một đợt của lịch = đợt gốc + đợt "phần còn lại". */
  pairNote: "Gồm đợt gốc và đợt “phần còn lại”.",
} as const;

/** Phần hoàn của đơn (BR-39, docs 15 §5.2): 4 số và từng số tiền phải trả khách. */
export const PAYABLE_LABELS = {
  title: "Số tiền phải trả khách",
  figures: {
    refundable: "Phải hoàn",
    refunded: "Đã hoàn",
    credited: "Đã chuyển thành khoản trừ",
    remaining: "Còn phải hoàn",
  },
  sources: {
    ORDER_CANCELLED: "Huỷ đơn",
    REMAINDER_CLOSED: "Đóng phần còn lại",
    GOODS_RETURNED: "Trả hàng",
    SHIPMENT_RETURNED: "Lô bên vận chuyển hoàn về",
    REDUCTION: "Bớt phần giao thiếu",
    FAILURE_TERMINATION: "Chấm dứt ca giao thất bại",
    // GT-44 (hợp đồng API P8 §L2): rút quyết định giao lại huỷ phí của nó; phần khách đã trả thành số phải trả khách
    FEE_CANCELLED: "Phí giao lại đã huỷ (rút quyết định)",
    UNKNOWN: UNKNOWN_LABEL,
  } as const satisfies Record<PayableSourceLabel | "UNKNOWN", string>,
  settlementSource: "Huỷ đơn / đóng phần còn lại / trả hàng",
  choice: {
    none: "Chưa chọn — coi như hoàn",
    REFUND: "Hoàn tiền",
    CREDIT: (code: string | null, amount: string | null) =>
      ["Giữ làm khoản trừ", code, amount ? `(${amount})` : null].filter(Boolean).join(" "),
  },
  choiceBy: {
    SALES: "Sale ghi",
    CUSTOMER: "Khách tự chọn trên cổng",
  } as Readonly<Record<string, string>>,
  /** Chỉ còn ở số phải trả của lần bớt đã huỷ trước 14/12/2026 (GT-43: bớt là cuối cùng). */
  cancelled: "Không còn phải trả — lần bớt đã được huỷ (trước 14/12/2026)",
  /** FAILURE_TERMINATION, FEE_CANCELLED: mở ca giao thất bại của số này (`failureCaseId`). */
  openFailureCase: "Xem ca giao thất bại",
  empty: "Đơn không có số tiền phải trả khách.",
  loading: "Đang tải số tiền phải trả khách…",
  failed: "Không tải được số tiền phải trả khách.",
  recordChoice: "Ghi lựa chọn của khách",
  changeMind: "Khách đổi ý — chuyển thành hoàn",
  rowActions: (source: string) => `Thao tác — ${source}`,
  defaultHint: "Khách chưa chọn thì Kế toán hoàn như thường (TT-11).",
  dialog: {
    title: "Ghi lựa chọn của khách",
    description: (amount: string) =>
      `Khách nhận lại ${amount} bằng chuyển khoản hoàn, hay giữ làm khoản trừ để trả các đơn khác của cùng khách (cùng mã số thuế). Khoản trừ không hết hạn và không tự giảm công nợ.`,
    choice: "Lựa chọn của khách",
    REFUND: "Hoàn tiền",
    REFUNDHint: "Kế toán chuyển khoản hoàn như thường.",
    CREDIT: "Giữ làm khoản trừ",
    CREDITHint:
      "Tạo khoản trừ bằng phần đơn còn phải hoàn (tối đa số tiền này). Đã giữ làm khoản trừ thì không đổi lại ở đây — khách đổi ý thì ghi trên khoản trừ.",
    creditUnavailable: "Không chọn được: đơn không còn phải hoàn.",
    refundCurrent: "Đang là lựa chọn hiện tại.",
    note: "Ghi chú (không bắt buộc)",
    notePlaceholder: "VD: Khách báo qua điện thoại ngày 12/12",
    submit: "Ghi lựa chọn",
    success: "Đã ghi lựa chọn của khách",
    failedTitle: "Không ghi được lựa chọn",
  },
} as const;

/** Khoản trừ của khách (BR-36, docs 15 §5.6, TT-12, TT-15). */
export const CUSTOMER_CREDIT_LABELS = {
  tab: "Khoản trừ",
  title: "Khoản trừ của khách",
  summary: (count: number, remaining: string) =>
    count === 0
      ? "Không có khoản trừ còn dùng được"
      : `${count} khoản còn dùng được · còn ${remaining}`,
  summaryHint:
    "Khoản trừ không tự giảm công nợ hay hạn mức; Kế toán dùng nó bằng phiếu thu đối trừ cho đơn khác của khách. Khoản trừ không hết hạn.",
  columns: {
    code: "Mã khoản trừ",
    sourceOrder: "Đơn nguồn",
    source: "Nguồn",
    amount: "Số tiền",
    used: "Đã dùng",
    refunded: "Đã chuyển hoàn",
    remaining: "Còn lại",
    status: "Trạng thái",
    createdAt: "Tạo lúc",
    actions: "Thao tác",
  },
  statuses: {
    OPEN: "Còn dùng được",
    USED: "Đã dùng hết",
    REFUNDED: "Đã chuyển thành hoàn",
    UNKNOWN: UNKNOWN_LABEL,
  } as const satisfies Record<CustomerCreditStatus | "UNKNOWN", string>,
  viewUses: "Xem các lần dùng",
  rowActions: (code: string) => `Thao tác — ${code}`,
  caption: (shown: number, total: number) =>
    shown === total ? `${total} khoản trừ` : `Hiển thị ${shown} / ${total} khoản trừ mới nhất`,
  empty: "Khách chưa có khoản trừ nào",
  emptyDescription:
    "Khoản trừ sinh ra khi khách chọn giữ số tiền phải hoàn của một đơn để trả các đơn khác.",
  failed: "Không tải được khoản trừ của khách.",
  retry: "Thử lại",
  uses: {
    title: (code: string) => `Các lần dùng khoản trừ ${code}`,
    order: "Đơn",
    installment: "Đợt / khoản phí được trả",
    amount: "Số tiền",
    recordedAt: "Lập lúc",
    status: "Phiếu đối trừ",
    recorded: "Còn hiệu lực",
    voided: (date: string) => `Đã huỷ ${date} — đã khôi phục vào khoản trừ`,
    empty: "Chưa dùng lần nào.",
    loading: "Đang tải…",
    failed: "Không tải được các lần dùng.",
    viewReceipt: "Xem phiếu",
    refundedNote: (date: string, by: string | null) =>
      by
        ? `Khách đổi ý ngày ${date} (${by} ghi): phần còn lại đã chuyển thành hoàn.`
        : `Khách đổi ý ngày ${date}: phần còn lại đã chuyển thành hoàn.`,
    close: "Đóng",
  },
  conversion: {
    title: "Khách đổi ý — chuyển thành hoàn",
    description: (remaining: string, order: string) =>
      `Toàn bộ phần còn lại ${remaining} của khoản trừ thành tiền còn phải hoàn của đơn ${order}; Kế toán hoàn như thường. Khoản trừ chuyển sang “Đã chuyển thành hoàn”, không dùng đối trừ được nữa.`,
    reason: "Lý do",
    reasonPlaceholder: "VD: Khách muốn nhận lại tiền, báo qua email ngày 14/12",
    reasonRequired: "Nhập lý do khách đổi ý.",
    reasonTooLong: (max: number) => `Lý do tối đa ${max} ký tự.`,
    loading: "Đang tải khoản trừ…",
    submit: "Chuyển thành hoàn",
    success: "Đã chuyển khoản trừ thành tiền còn phải hoàn",
    failedTitle: "Không chuyển được",
  },
} as const;

/** Phiếu thu đối trừ (docs 15 §4.2 bước 6c, §4.4 bước 13a, BR-36, TT-16 – TT-18). */
export const OFFSET_RECEIPT_LABELS = {
  kindLabel: "Loại phiếu thu",
  kinds: { BANK: "Tiền ngân hàng", OFFSET: "Đối trừ khoản trừ" },
  description:
    "Trả một đợt hoặc một khoản phí (phí huỷ, phí giao lại, phụ phí đổi địa chỉ) của đơn khác bằng khoản trừ của khách: không có mã sao kê, ngày lập là hôm nay, không vào sổ dòng tiền và không khớp giao dịch ngân hàng. Huỷ phiếu thì số tiền được khôi phục vào khoản trừ.",
  credit: "Khoản trừ dùng",
  creditPlaceholder: "Chọn khoản trừ…",
  creditOption: (order: string, remaining: string) => `Từ đơn ${order} · còn ${remaining}`,
  creditRequired: "Chọn khoản trừ",
  creditsLoading: "Đang tải khoản trừ của khách…",
  creditsFailed: "Không tải được khoản trừ của khách.",
  retry: "Thử lại",
  noCredits:
    "Khách không có khoản trừ còn dùng được cho đợt / khoản phí này (khoản trừ không đối trừ vào chính đơn sinh ra nó).",
  // TT-22 (hợp đồng API P8 §L3): khoản phí của đơn khác cùng khách cũng trả được bằng khoản trừ
  installment: "Đợt / khoản phí được trả",
  installmentPlaceholder: "Chọn đợt hoặc khoản phí…",
  installmentRequired: "Chọn đợt hoặc khoản phí được trả",
  noInstallments: "Khách không còn đợt / khoản phí nào của đơn khác nhận được tiền đối trừ.",
  installmentOption: (contract: string, outstanding: string) =>
    `Hợp đồng ${contract} · còn phải thu ${outstanding}`,
  sameOrder: "Đợt thuộc đơn sinh ra khoản trừ — chọn đợt của đơn khác.",
  amount: "Số tiền đối trừ",
  amountMax: (max: string) =>
    `Tối đa ${max} (phần còn lại của khoản trừ và số đợt / khoản phí còn phải thu).`,
  amountTooMuch: "Vượt phần còn lại của khoản trừ hoặc số đợt / khoản phí còn phải thu",
  note: "Ghi chú (không bắt buộc)",
  submit: "Lập phiếu đối trừ",
  recorded: (amount: string) => `Đã lập phiếu đối trừ ${amount}`,
  chip: "Đối trừ",
  referenceFallback: "Phiếu đối trừ",
  creditRow: "Khoản trừ đã dùng",
  noBankTransaction: "Phiếu đối trừ — không có giao dịch ngân hàng",
  voidHint: "Phiếu đối trừ: huỷ sẽ khôi phục số tiền về khoản trừ của khách.",
} as const;

/** Cột "Khoản trừ còn lại" của công nợ phải thu (docs 15 §4.7, TT-12). */
export const RECEIVABLES_CREDIT_LABELS = {
  column: "Khoản trừ còn lại",
  hint: "Tổng còn lại của các khoản trừ còn dùng được của khách. Không trừ vào còn phải thu, tổng nợ, dư nợ hay hạn mức (TT-12).",
  short: "Không trừ nợ",
} as const;

/** Mã lỗi P8 (hợp đồng API P8 §K) — câu dự phòng khi BE không kèm câu tiếng Việt. */
export const P8_PAYMENT_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  CUSTOMER_PAYABLE_NOT_FOUND:
    "Không có số tiền phải trả khách này trên đơn. Dữ liệu đã được tải lại.",
  CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED: "Không ghi được lựa chọn của khách cho số tiền này lúc này.",
  CUSTOMER_CREDIT_NOT_FOUND: "Không tìm thấy khoản trừ này.",
  CUSTOMER_CREDIT_NOT_OPEN: "Khoản trừ này không còn mở (đã dùng hết hoặc đã chuyển thành hoàn).",
  OFFSET_RECEIPT_SELF:
    "Không đối trừ khoản trừ vào đợt của chính đơn sinh ra nó — chọn đợt của đơn khác.",
  OFFSET_RECEIPT_EXCEEDS_CREDIT:
    "Số tiền vượt phần còn lại của khoản trừ. Dữ liệu đã được tải lại.",
};

/** `details.reason` của 409 CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED. */
export const PAYABLE_CHOICE_REFUSALS: Readonly<Record<string, string>> = {
  ALREADY_CREDIT: "Số tiền này đã chuyển thành khoản trừ; khách đổi ý thì ghi trên khoản trừ.",
  CANCELLED: "Số tiền này không còn phải trả: lần bớt đã được huỷ (trước 14/12/2026).",
  NOTHING_TO_REFUND: "Đơn không còn tiền phải hoàn: đã hoàn hoặc đã chuyển thành khoản trừ.",
};

/** Phần 9 (BR-39, TT-8): trạng thái đơn hoàn tiền chỉ còn ở dữ liệu cũ. */
export const ORDER_STATUS_P9_LABELS = {
  legacyStatus: (label: string) => `${label} (dữ liệu cũ)`,
} as const;
