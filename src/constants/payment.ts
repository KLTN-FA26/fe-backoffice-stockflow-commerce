/**
 * Thanh toán theo hợp đồng & công nợ (docs ecommerce/15-payment) — hằng số của màn Kế toán:
 * đợt thanh toán, phiếu thu, hoàn tiền. Một file riêng (như `inventory.ts`) để import trực tiếp
 * `@/constants/payment`, không chạm các file hằng số chung.
 */

/* ── Quyền (BE `PaymentResources`, seed V20261108002400 + V20261108003000) ───────────────── */

/**
 * Đợt thanh toán — resource `payment-installments`: VIEW_PAGE + READ cho Kế toán, Sales (xem để gửi
 * thông tin chuyển khoản / nhắc nợ) và Quản trị hệ thống. Không có action ghi: đợt do hệ thống sinh.
 */
export const PAYMENT_INSTALLMENT_PERMISSIONS = {
  viewPage: "payment-installments:VIEW_PAGE",
  read: "payment-installments:READ",
} as const;

/**
 * Phiếu thu — resource `payment-receipts`: CREATE = lập phiếu thu (`POST /payment-receipts`),
 * UPDATE = huỷ phiếu thu ghi sai (`POST /payment-receipts/{id}/void`). Seed: Kế toán + Quản trị hệ thống.
 */
export const PAYMENT_RECEIPT_PERMISSIONS = {
  viewPage: "payment-receipts:VIEW_PAGE",
  read: "payment-receipts:READ",
  create: "payment-receipts:CREATE",
  update: "payment-receipts:UPDATE",
  /** `GET /payment-receipts/export` (Excel). Seed: Kế toán (V20261126000100). */
  export: "payment-receipts:EXPORT",
} as const;

/**
 * Hoàn tiền — resource `payment-refunds`: CREATE = ghi nhận đã hoàn, UPDATE = huỷ ghi nhận ghi sai.
 * Seed: Kế toán + Quản trị hệ thống đủ 4 action; Sales chỉ VIEW_PAGE + READ (theo dõi để trả lời khách).
 * Định nghĩa duy nhất nằm ở `./permissions` (màn đơn cũng đọc cùng resource), re-export ở đây cho màn Kế toán.
 */
export { PAYMENT_REFUND_PERMISSIONS } from "./permissions";

/**
 * Công nợ phải thu theo khách — resource `reporting-receivables` (BE `ReceivablesReportController`,
 * `GET /reports/receivables`; seed V20261126000100): VIEW_PAGE + READ cho Kế toán, Sales, Sales Manager; EXPORT cho Kế
 * toán và Sales Manager. Không phải `payment-installments`: một tài khoản xem được đợt chưa chắc xem được báo cáo này.
 */
export const RECEIVABLES_REPORT_PERMISSIONS = {
  viewPage: "reporting-receivables:VIEW_PAGE",
  read: "reporting-receivables:READ",
  export: "reporting-receivables:EXPORT",
} as const;

/**
 * Cho giao trước khi trả (accounting plan K5, BE `HandoverGrantController`): lý do bắt buộc, 1–500 ký tự
 * (`GrantRequest @NotBlank @Size(max = 500)`). Ghi / huỷ dùng `sales-contracts:UPDATE` của Sale; đọc nhật ký dùng
 * `payment-installments:READ`.
 */
export const HANDOVER_GRANT_REASON_MAX = 500;
export const HANDOVER_GRANT_PAGE_SIZE = 20;
/** BE `GET /handover-grants`: `size` trên 200 → 400. */
export const HANDOVER_GRANT_MAX_PAGE_SIZE = 200;

/* ── Route ───────────────────────────────────────────────────────────────────────────────── */

const PAYMENT_BASE = "/admin/payment";

export const PAYMENT_ROUTES = {
  installments: {
    list: `${PAYMENT_BASE}/installments`,
    detail: (id: string) => `${PAYMENT_BASE}/installments/${encodeURIComponent(id)}`,
    /** Các đợt của một đơn (docs 15 §5.2) — segment tĩnh `orders` ưu tiên hơn `[id]`. */
    ofOrder: (orderId: string, returnLoad?: { loadId: string; loadCode: string }) =>
      `${PAYMENT_BASE}/installments/orders/${encodeURIComponent(orderId)}${
        // Đi từ lý do chặn bàn giao của một chuyến: nhớ chuyến để "Quay lại chuyến" sau khi lập phiếu thu (S07-5).
        returnLoad
          ? `?loadId=${encodeURIComponent(returnLoad.loadId)}&loadCode=${encodeURIComponent(returnLoad.loadCode)}`
          : ""
      }`,
    byCustomer: (customerId: string) =>
      `${PAYMENT_BASE}/installments?customerId=${encodeURIComponent(customerId)}`,
    /** Công nợ phải thu (BE-5): đợt đã đến mốc và còn nợ (`owing=true`: DUE hoặc PARTIALLY_PAID). */
    receivables: `${PAYMENT_BASE}/installments?owing=true`,
    /**
     * "Đã giao, chưa thu" (HOP-DONG-API-2 §C6, E-BO8): đợt trả sau khi giao còn nợ — `GET /installments` đã có sẵn hai bộ
     * lọc này, không cần BE mới.
     */
    deliveredNotCollected: `${PAYMENT_BASE}/installments?milestone=AFTER_DELIVERY&owing=true`,
    /** Đợt đã quá hạn (cờ `overdue`, WF-05 fix plan §8). */
    overdue: `${PAYMENT_BASE}/installments?owing=true&overdue=true`,
    /** Các đợt còn nợ của một khách — đích drill-down của trang công nợ theo khách (BO-UX-37). */
    owingByCustomer: (customerId: string) =>
      `${PAYMENT_BASE}/installments?owing=true&customerId=${encodeURIComponent(customerId)}`,
    /** The overdue signing installments of one customer: outside the five age groups of the receivables report. */
    signingOverdueOf: (customerId: string) =>
      `${PAYMENT_BASE}/installments?milestone=ON_SIGNING&owing=true&overdue=true&customerId=${encodeURIComponent(customerId)}`,
  },
  receipts: {
    list: `${PAYMENT_BASE}/receipts`,
    detail: (id: string) => `${PAYMENT_BASE}/receipts/${encodeURIComponent(id)}`,
    byCustomer: (customerId: string) =>
      `${PAYMENT_BASE}/receipts?customerId=${encodeURIComponent(customerId)}`,
    /** The receipts of one order: the BE's search box matches the order number (PR #497). */
    ofOrder: (orderNumber: string) =>
      `${PAYMENT_BASE}/receipts?q=${encodeURIComponent(orderNumber)}`,
  },
  /** Sổ dòng tiền (duyệt 05/12): tài khoản ngân hàng công ty, số dư đầu / cuối kỳ, từng giao dịch SePay. */
  bankLedger: `${PAYMENT_BASE}/bank-ledger`,
  /** Công nợ phải thu theo khách (BO-UX-37, BE `GET /reports/receivables`). */
  receivables: `${PAYMENT_BASE}/receivables`,
  /** Công nợ MỘT khách: hạn mức, tuổi nợ 5 nhóm, đợt chưa thu, tiền đã thu kèm dữ liệu SePay. */
  receivablesOf: (customerId: string) =>
    `${PAYMENT_BASE}/receivables/${encodeURIComponent(customerId)}`,
  /** D58 §2.L: redelivery fees cancelled after the customer paid them: Accounting give them back and record it. */
  redeliveryRefunds: `${PAYMENT_BASE}/redelivery-refunds`,
  /** HOP-DONG-API-L6 §D: quyết định giao lại do lỗi khách chờ Kế toán nhập phí. */
  redeliveryFees: `${PAYMENT_BASE}/redelivery-fees`,
  /** HOP-DONG-API-L6 §E: đổi địa chỉ sau khi ký chờ Kế toán nhập phụ phí. */
  addressSurcharges: `${PAYMENT_BASE}/address-surcharges`,
  refunds: {
    list: `${PAYMENT_BASE}/refunds`,
    byCustomer: (customerId: string) =>
      `${PAYMENT_BASE}/refunds?customerId=${encodeURIComponent(customerId)}`,
    ofOrder: (orderId: string) => `${PAYMENT_BASE}/refunds/${encodeURIComponent(orderId)}`,
  },
} as const;

/* ── Trạng thái (docs 15 §5.1, §5.2, §5.3 — nguyên văn) ─────────────────────────────────── */

/**
 * Giá trị BE thêm sau mà FE chưa biết (trạng thái đợt / phiếu / hoàn, mốc, loại tính hoàn) đọc về thành `UNKNOWN` (WF-05
 * BO-11, audit C-32): hiển thị "Không rõ", không mở thao tác nào. KHÔNG bao giờ gửi lên BE (bộ lọc dùng kiểu `…ApiStatus`).
 */
export const PAYMENT_UNKNOWN = "UNKNOWN" as const;

/**
 * BE `InstallmentStatus`; `Cancelled` bổ sung ngoài danh sách đã chốt (docs 15 §5.1, 2026-11-05). Quá hạn
 * KHÔNG phải trạng thái: là cờ `overdue: boolean` của đợt (plan WF-02 F1).
 */
export const INSTALLMENT_API_STATUSES = [
  "NOT_DUE",
  "DUE",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED",
] as const;
export type InstallmentApiStatus = (typeof INSTALLMENT_API_STATUSES)[number];
export type InstallmentReadStatus = InstallmentApiStatus | typeof PAYMENT_UNKNOWN;
/**
 * Trạng thái lọc được ở `GET /installments`. Quá hạn là CỜ `overdue` tính từ hạn trả khi đọc (WF-05 fix
 * plan §8) — `status=OVERDUE` bị BE trả 400 `INSTALLMENT_OVERDUE_IS_A_FLAG`; lọc quá hạn bằng `overdue=true`.
 */
export const INSTALLMENT_FILTER_STATUSES = [
  "NOT_DUE",
  "DUE",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED",
] as const satisfies readonly InstallmentApiStatus[];
export const INSTALLMENT_STATUS_BY_API = {
  NOT_DUE: "Not Due",
  DUE: "Due",
  PARTIALLY_PAID: "Partially Paid",
  PAID: "Paid",
  CANCELLED: "Cancelled",
  // status-map: "UNKNOWN" → "Không rõ"
  UNKNOWN: "UNKNOWN",
} as const satisfies Record<InstallmentReadStatus, string>;
/** Trạng thái HIỂN THỊ: đợt còn nợ có cờ `overdue` hiện "Overdue" (chỉ để vẽ, không gửi lên BE). */
export type InstallmentDisplayStatus = InstallmentReadStatus | "OVERDUE";
export const INSTALLMENT_DISPLAY_STATUS_BY_API = {
  ...INSTALLMENT_STATUS_BY_API,
  OVERDUE: "Overdue",
} as const satisfies Record<InstallmentDisplayStatus, string>;

/**
 * Mốc của đợt — BE `InstallmentMilestone`. `CANCELLATION_FEE` không phải mốc của lịch: là khoản phí
 * huỷ còn thiếu (docs 15 §4.6 bước 18), thu như một đợt.
 */
export const INSTALLMENT_MILESTONES = [
  "ON_SIGNING",
  "BEFORE_DELIVERY",
  "AFTER_DELIVERY",
  "CANCELLATION_FEE",
  // Phí chuyến giao không thành (khách từ chối / sai địa chỉ) — trả như một đợt (BE 4B, WF-05 §2-3).
  "FAILED_TRIP_FEE",
  // Phụ phí đổi địa điểm giao sau khi ký (HOP-DONG-API-2 §C3.1): phụ phí + thuế GTGT, đến hạn ngay, không chặn bàn giao.
  "ADDRESS_CHANGE_FEE",
] as const;
export type InstallmentMilestone = (typeof INSTALLMENT_MILESTONES)[number];
export type InstallmentReadMilestone = InstallmentMilestone | typeof PAYMENT_UNKNOWN;

/**
 * Mốc của khoản phí (BE `InstallmentMilestone.isFee`): khoản phí không phải đợt của lịch thanh toán, nên không gọi
 * "Đợt 21" — hiện tên khoản phí (FE-7).
 */
export const FEE_INSTALLMENT_MILESTONES = [
  "CANCELLATION_FEE",
  "FAILED_TRIP_FEE",
  "ADDRESS_CHANGE_FEE",
] as const satisfies readonly InstallmentMilestone[];

/**
 * Số thứ tự dành cho khoản phí (BE `Installment.FIRST_FEE_SEQ` / `LAST_FEE_SEQ`): lịch có tối đa 20 đợt (14 BR-13), khoản
 * phí đánh số 21–40. Chỉ dùng khi dữ liệu không mang mốc (thẻ chuyển khoản trong chat) — có mốc thì đọc mốc.
 */
export const FEE_INSTALLMENT_SEQ = { first: 21, last: 40 } as const;

/** Trạng thái đợt còn nhận tiền: chưa `Paid` / `Cancelled` (docs 15 BR-05; BE `InstallmentStatus.takesMoney`). */
export const INSTALLMENT_PAYABLE_STATUSES = [
  "NOT_DUE",
  "DUE",
  "PARTIALLY_PAID",
] as const satisfies readonly InstallmentApiStatus[];

/** Phiếu thu và ghi nhận hoàn (docs 15 §5.3): `Recorded` → `Voided`. */
export const RECEIPT_API_STATUSES = ["RECORDED", "VOIDED"] as const;
export type ReceiptApiStatus = (typeof RECEIPT_API_STATUSES)[number];
export type ReceiptReadStatus = ReceiptApiStatus | typeof PAYMENT_UNKNOWN;
export const RECEIPT_STATUS_BY_API = {
  RECORDED: "Recorded",
  VOIDED: "Voided",
  UNKNOWN: "UNKNOWN",
} as const satisfies Record<ReceiptReadStatus, string>;

/** Trạng thái thanh toán của đơn — tính từ các đợt, không lưu (docs 15 §5.2). */
export const ORDER_PAYMENT_API_STATUSES = ["UNPAID", "PARTIALLY_PAID", "PAID"] as const;
export type OrderPaymentApiStatus = (typeof ORDER_PAYMENT_API_STATUSES)[number];
export type OrderPaymentReadStatus = OrderPaymentApiStatus | typeof PAYMENT_UNKNOWN;
export const ORDER_PAYMENT_STATUS_BY_API = {
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially Paid",
  PAID: "Paid",
  UNKNOWN: "UNKNOWN",
} as const satisfies Record<OrderPaymentReadStatus, string>;

/** Tình trạng hoàn tiền của đơn — tính ra, không lưu (docs 15 §5.3). */
export const REFUND_API_STATUSES = ["NONE", "PENDING", "PARTIALLY_REFUNDED", "REFUNDED"] as const;
export type RefundApiStatus = (typeof REFUND_API_STATUSES)[number];
export type RefundReadStatus = RefundApiStatus | typeof PAYMENT_UNKNOWN;

/**
 * Nguồn của một lần tính hoàn (BE `OrderSettlement.Kind`; docs 15 §4.5, §4.6): huỷ đơn, đóng phần còn lại, trả hàng, và
 * (WF-05 Q-2, BE-03) lô bên vận chuyển hoàn về / thất lạc — tính như khách trả hàng: đợt của chính lô trước, rồi nợ cũ, thừa thì hoàn.
 */
export const SETTLEMENT_KINDS = [
  "ORDER_CANCELLED",
  "REMAINDER_CLOSED",
  "GOODS_RETURNED",
  "SHIPMENT_RETURNED",
] as const;
export type SettlementKind = (typeof SETTLEMENT_KINDS)[number];
export type SettlementReadKind = SettlementKind | typeof PAYMENT_UNKNOWN;

/* ── P8: tách đợt, số phải trả khách, khoản trừ, phiếu thu đối trừ (hợp đồng API P8 §A, §C–§E) ──── */

/**
 * Đợt tách khi giao có ngoại lệ (docs 15 BR-38, TT-10): `ORIGINAL` = đợt gốc theo số thùng nhận, `REMAINDER` = đợt con
 * "phần còn lại", chưa có hạn tới khi đợt giao thành đã giao (giao bù / bớt). null = đợt chưa tách.
 */
export const INSTALLMENT_SPLIT_ROLES = ["ORIGINAL", "REMAINDER"] as const;
export type InstallmentSplitRole = (typeof INSTALLMENT_SPLIT_ROLES)[number];
/** Đến hạn vì Sale quyết "giữ hàng chờ khách" (docs 15 BR-34, TT-6). */
export const INSTALLMENT_DUE_BASES = ["HOLD_FOR_CUSTOMER"] as const;
export type InstallmentDueBasis = (typeof INSTALLMENT_DUE_BASES)[number];

/** Loại phiếu thu (docs 15 §4.2 bước 6c): tiền ngân hàng (mặc định) hoặc đối trừ khoản trừ của khách. */
export const RECEIPT_KINDS = ["BANK", "OFFSET"] as const;
export type ReceiptKind = (typeof RECEIPT_KINDS)[number];

/**
 * Nguồn của một số phải trả khách (BE `CustomerPayable.sourceKind`). GT-44 (hợp đồng API P8 §L2): `FEE_CANCELLED` — phần
 * khách đã trả của phí giao lại bị huỷ khi Sale rút quyết định giao lại.
 */
export const PAYABLE_SOURCE_KINDS = [
  "SETTLEMENT",
  "REDUCTION",
  "FAILURE_TERMINATION",
  "FEE_CANCELLED",
] as const;
/** Nguồn đọc được của số phải trả (BE `sourceLabel`): loại lần tính, bớt, chấm dứt ca, phí giao lại đã huỷ. */
export const PAYABLE_SOURCE_LABELS = [
  "ORDER_CANCELLED",
  "REMAINDER_CLOSED",
  "GOODS_RETURNED",
  "SHIPMENT_RETURNED",
  "REDUCTION",
  "FAILURE_TERMINATION",
  "FEE_CANCELLED",
] as const;
export type PayableSourceLabel = (typeof PAYABLE_SOURCE_LABELS)[number];
/** Lựa chọn của khách (TT-11): hoàn, hoặc giữ làm khoản trừ. Chưa chọn (null) = hoàn. */
export const PAYABLE_CHOICES = ["REFUND", "CREDIT"] as const;
export type PayableChoice = (typeof PAYABLE_CHOICES)[number];
/** Ai ghi lựa chọn: Sale, hay khách tự chọn trên cổng. */
export const PAYABLE_CHOICE_SOURCES = ["SALES", "CUSTOMER"] as const;
/** Khoản trừ của khách (docs 15 §5.6): còn dùng được → dùng hết / khách đổi ý chuyển thành hoàn. */
export const CUSTOMER_CREDIT_STATUSES = ["OPEN", "USED", "REFUNDED"] as const;
export type CustomerCreditStatus = (typeof CUSTOMER_CREDIT_STATUSES)[number];

/**
 * Không có quyền mới (hợp đồng API P8 §I): đọc số phải trả / khoản trừ = `payment-refunds:READ` (Kế toán, Sale, QLKD);
 * Sale ghi lựa chọn của khách và "khách đổi ý" = `sales-order-holds:UPDATE` (như thực hiện thẻ giao thiếu); phiếu thu đối
 * trừ / huỷ = quyền phiếu thu có sẵn.
 */
export const CUSTOMER_MONEY_PERMISSIONS = {
  read: "payment-refunds:READ",
  recordChoice: "sales-order-holds:UPDATE",
} as const;

/* ── Giới hạn (BE `RecordReceiptRequest`, `VoidReceiptRequest`, `RecordRefundRequest`) ────── */

export const PAYMENT_LIMITS = {
  /** `reference` ≤ 100 ký tự (docs 15 §3, BR-03). */
  referenceMax: 100,
  /** Ký tự cho phép của mã tham chiếu sao kê: chữ, số, khoảng trắng và `. _ / : # -`. */
  referencePattern: /^[\p{L}\p{N} ._/:#-]+$/u,
  /** `note` ≤ 500. */
  noteMax: 500,
  /** Lý do huỷ phiếu thu / huỷ ghi nhận hoàn ≤ 500 (docs 15 §3). */
  reasonMax: 500,
  /** Một phiếu thu tối đa 100 dòng. */
  linesMax: 100,
  /** Số tiền mỗi dòng: số nguyên đồng ≥ 1, tối đa 15 chữ số. */
  amountMin: 1,
  amountDigitsMax: 15,
  /** Trần `size` của BE (`Pages.MAX_PAGE_SIZE`). */
  pageSizeMax: 200,
  /** P8: ghi chú khi ghi lựa chọn của khách ≤ 500; lý do "khách đổi ý" bắt buộc, ≤ 500 (BE `CustomerPayableResponses`). */
  choiceNoteMax: 500,
  conversionReasonMax: 500,
} as const;

/**
 * Khoá localStorage của cấu hình trang (số dòng / trang). Bộ lọc nằm trên URL (state-persistence.md).
 * Để ở file này thay vì `STORAGE_KEYS` để không chạm hằng số chung.
 */
export const PAYMENT_STORAGE_KEYS = {
  installmentsConfig: "stockflow:admin:payment:installments:config",
  receiptsConfig: "stockflow:admin:payment:receipts:config",
  refundsConfig: "stockflow:admin:payment:refunds:config",
  installmentsColumns: "stockflow:admin:payment:installments:columns",
  receiptsColumns: "stockflow:admin:payment:receipts:columns",
  receivablesConfig: "stockflow:admin:payment:receivables:config",
  // v3: the table opens on total, overdue, oldest and not due (29/12/2026); a choice saved for the old eight columns would hide them
  receivablesColumns: "stockflow:admin:payment:receivables:columns:v3",
} as const;
