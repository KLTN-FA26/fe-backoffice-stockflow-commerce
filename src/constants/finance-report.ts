/**
 * Màn tài chính (duyệt 05/12/2026; BE `/reports/finance/**`, quyền `reporting-finance`): "Việc của bạn" của Kế toán, Tổng
 * quan tài chính, danh sách drill-down, Thanh toán theo hợp đồng và công nợ một khách. Import thẳng `@/constants/finance-report`.
 * Nhãn: `labels-finance-report.ts`.
 */

/** Đường dẫn BE (axios base URL đã có `/api/v1`). */
export const FINANCE_REPORT_API = {
  overview: "/reports/finance/overview",
  installments: "/reports/finance/installments",
  vehicleCosts: "/reports/finance/vehicle-costs",
  contracts: "/reports/finance/contracts",
  /** Báo cáo công nợ phải thu — `?customerId=` một khách, `?sort=exposure,desc` top khách theo dư nợ. */
  receivables: "/reports/receivables",
  /** Nguồn của "Cần xử lý hôm nay" và phiếu thu của một khách — danh sách có sẵn của module khác. */
  bankTransactions: "/bank-transactions",
  einvoices: "/einvoices",
  paymentSchedules: "/customers/payment-schedules",
  creditRequests: "/credit-requests",
  receipts: "/payment-receipts",
} as const;

export const FINANCE_QUERY_ROOT = "finance-report" as const;

/* ── Kỳ ──────────────────────────────────────────────────────────────────────────────────── */

export const FINANCE_PERIOD_PRESETS = ["today", "week", "month", "quarter", "custom"] as const;
export type FinancePeriodPreset = (typeof FINANCE_PERIOD_PRESETS)[number];
/** Mặc định đã duyệt (05/12): Tháng này. */
export const FINANCE_DEFAULT_PERIOD: FinancePeriodPreset = "month";

/** Khoá URL của kỳ — dùng chung mọi khối của một trang, và mang sang các trang drill-down. */
export const FINANCE_PERIOD_URL_KEYS = { period: "period", from: "from", to: "to" } as const;

/** Blocks of Tổng quan tài chính a link may lead straight to (`…/reports/finance#sales`). */
export const FINANCE_SECTIONS = { sales: "sales" } as const;

/* ── Tập đợt (BE `set=`) ────────────────────────────────────────────────────────────────── */

/** Tập đợt của `GET /reports/finance/installments?set=` — cùng điều kiện SQL với con số ở ô tổng quan. */
export const FINANCE_INSTALLMENT_SETS = [
  "OPEN",
  "OVERDUE",
  "DUE_SOON",
  "OVERDUE_RECEIVABLE",
  "NOT_YET_DUE",
  "OVERDUE_1_30",
  "OVERDUE_31_60",
  "OVERDUE_61_90",
  "OVERDUE_OVER_90",
  /** Thêm cho "Việc của bạn" của Kế toán (BE #646): dự kiến thu 30 ngày; quá hạn hoặc đến hạn 7 ngày. */
  "DUE_30",
  "DUE_OR_OVERDUE",
] as const;
export type FinanceInstallmentSet = (typeof FINANCE_INSTALLMENT_SETS)[number];

/** Năm nhóm tuổi nợ: khoá của `overview.aging` ↔ tập đợt (thứ tự hiện trên màn). */
export const FINANCE_AGING_BUCKETS = [
  { key: "notYetDue", set: "NOT_YET_DUE" },
  { key: "overdue1To30", set: "OVERDUE_1_30" },
  { key: "overdue31To60", set: "OVERDUE_31_60" },
  { key: "overdue61To90", set: "OVERDUE_61_90" },
  { key: "overdueOver90", set: "OVERDUE_OVER_90" },
] as const satisfies readonly { key: string; set: FinanceInstallmentSet }[];
export type FinanceAgingKey = (typeof FINANCE_AGING_BUCKETS)[number]["key"];

/** `sort` của danh sách đợt (BE: updatedAt mặc định giảm dần). */
export const FINANCE_INSTALLMENT_SORTABLE = new Set(["dueDate", "outstanding", "daysOverdue"]);
/** `sort` của danh sách hợp đồng (BE: signedOn mặc định giảm dần). */
export const FINANCE_CONTRACT_SORTABLE = new Set(["signedOn", "value", "owed", "overdue"]);

/** Kết quả chuyến thuê xe (BE `result`). */
export const VEHICLE_COST_RESULTS = ["DELIVERED", "DELIVERY_FAILED", "IN_TRANSIT"] as const;

/* ── Giới hạn ────────────────────────────────────────────────────────────────────────────── */

export const FINANCE_LIMITS = {
  /** "Cần xử lý hôm nay": bao nhiêu đợt quá hạn nhất / giao dịch / hoá đơn hiện ở trang chủ. */
  urgentInstallments: 3,
  urgentBankTransactions: 5,
  urgentEInvoices: 5,
  /** Schedules and credit requests waiting for approval (owner, 25/12): the ones that waited longest. */
  urgentApprovals: 3,
  /** The BE lists those by last change, so this many are read to find the longest waits among them. */
  urgentApprovalsRead: 50,
  /** Top khách theo dư nợ (BE `sort=exposure,desc&size=`). */
  topCustomers: 5,
  /** Đợt chưa thu hiện ở trang một khách / phiếu thu gần nhất của khách. */
  customerInstallments: 20,
  customerReceipts: 10,
  /** Số ngày của "Đến hạn" (BE `dueSoon.days`) — chỉ để ghi nhãn khi BE không gửi. */
  dueSoonDays: 7,
  /** Quá bao nhiêu phút ở "Đang gửi" thì tính là kẹt (BE `einvoices.stuck`). */
  stuckMinutes: 30,
} as const;

/** `customerCode` của báo cáo công nợ là MST khi khách có MST (10, 10-3 hoặc 12 chữ số) — hiện một lần "MST …". */
export const TAX_CODE_PATTERN = /^(\d{10}(-\d{3})?|\d{12})$/;

export const FINANCE_STORAGE_KEYS = {
  installmentsConfig: "stockflow:admin:reports:finance:installments:config",
  vehicleCostsConfig: "stockflow:admin:reports:finance:vehicle-costs:config",
  contractsConfig: "stockflow:admin:reports:contract-payments:config",
} as const;
