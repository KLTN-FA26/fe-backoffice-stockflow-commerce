/**
 * Sổ dòng tiền (duyệt 05/12/2026; BE `BankLedgerController`, `/bank-ledger`, resource `payment-bank-ledger`): tài khoản ngân hàng
 * nhận tiền của công ty đã làm gì trong kỳ, đọc từ giao dịch SePay báo về — số dư đầu kỳ do Kế toán nhập theo sao kê. Import
 * thẳng `@/constants/bank-ledger`. Nhãn: `labels-bank-ledger.ts`.
 */

/** Đường dẫn BE (axios base URL đã có `/api/v1`). */
export const BANK_LEDGER_API = {
  ledger: "/bank-ledger",
  manualReceipts: "/bank-ledger/manual-receipts",
  openings: "/bank-ledger/openings",
  opening: (day: string) => `/bank-ledger/openings/${encodeURIComponent(day)}`,
  export: "/bank-ledger/export",
} as const;

export const BANK_LEDGER_QUERY_ROOT = "bank-ledger" as const;

/** Chiều giao dịch (BE `direction`): IN = tiền vào tài khoản, OUT = tiền ra. */
export const BANK_LEDGER_DIRECTIONS = ["IN", "OUT"] as const;
export type BankLedgerDirection = (typeof BANK_LEDGER_DIRECTIONS)[number];

/** Một giá trị khớp cho mỗi dòng (BE `match`). `UNKNOWN`: giá trị BE thêm sau mà FE chưa biết. */
export const BANK_LEDGER_MATCHES = ["MATCHED", "UNMATCHED", "REFUND_MATCHED", "IGNORED"] as const;
export type BankLedgerMatch = (typeof BANK_LEDGER_MATCHES)[number];
export const BANK_LEDGER_UNKNOWN = "UNKNOWN" as const;

/** Nguồn số dư đầu kỳ (BE `opening.source`). */
export const BANK_LEDGER_OPENING_SOURCES = ["ENTERED", "DERIVED"] as const;

/** Khoá URL của bộ lọc bảng (kỳ dùng khoá `period` / `from` / `to` của màn tài chính). */
export const BANK_LEDGER_URL_KEYS = { direction: "direction", match: "match" } as const;

export const BANK_LEDGER_LIMITS = {
  /** Ghi chú số dư đầu kỳ ≤ 500 ký tự (BE `EnterOpeningBalanceRequest`). */
  noteMax: 500,
  /** Phiếu thu tay chưa có chuyển khoản: số dòng mỗi trang của danh sách phía sau ô đối chiếu 4. */
  manualReceiptsPageSize: 20,
  /** Số tiền nhập tối đa 15 chữ số (đồng) — `MoneyInput`. */
  balanceDigitsMax: 15,
} as const;

export const BANK_LEDGER_STORAGE_KEYS = {
  tableConfig: "stockflow:admin:payment:bank-ledger:config",
} as const;

/** Tên file dự phòng khi BE không gửi `Content-Disposition`. */
export const BANK_LEDGER_EXPORT_FALLBACK_NAME = "so-dong-tien.xlsx";
export const BANK_LEDGER_XLSX_ACCEPT =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json";

/** Mã lỗi BE (en + vi bundle): nhập số dư khi chưa cấu hình tài khoản; giao dịch tiền ra không gán vào đợt. */
export const BANK_LEDGER_ERROR_CODES = {
  accountNotConfigured: "BANK_LEDGER_ACCOUNT_NOT_CONFIGURED",
  outgoing: "BANK_TRANSACTION_OUTGOING",
} as const;
