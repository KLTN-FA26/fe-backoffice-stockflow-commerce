/**
 * Báo cáo kế toán K6/K7 — DTO của BE `AccountingReportService` (records `Home`, `ReceiptsBook`, `LedgerReport`,
 * `AgeingReport`). Parse tại biên. Số tiền là `BigDecimal` → số JSON. `notes` của BE là câu tiếng Anh cho người đọc
 * API, không hiện trên màn (BO chỉ hiện tiếng Việt) nên không parse.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

const money = z.number();
const text = z.string().nullish();

/* ── Trang chủ dòng tiền (`GET /reports/accounting/home`) ─────────────── */

export const cashFlowSchema = z.object({
  currency: z.string(),
  /** Phiếu RECORDED theo ngày thu trong kỳ. */
  collected: money,
  collectedCount: z.number().int(),
  /** Còn nợ của đợt đã đến mốc, hạn trong [hôm nay, +6] / [hôm nay, +29]. */
  expectedNext7Days: money,
  expectedNext30Days: money,
  /** Đợt trả trước khi giao, chưa có hạn theo ngày. */
  beforeDeliveryWaiting: money,
  /** "65 (38 quá hạn)": quá hạn là tập con của đến hạn; gồm cả đợt ký quá hạn (như kiểm tra tín dụng). */
  dueCounts: z.object({
    dueIncludingOverdue: z.number().int(),
    overdueSubset: z.number().int(),
  }),
  periodEndTotalOwed: money,
  reachedInPeriod: money,
  /** Mẫu số 0 → null; BE bỏ trường null khỏi JSON (`non_null`) nên vắng cũng là không có. */
  dso: z.number().nullish(),
});

/** Đúng `totals` của `/reports/receivables` (cùng code ở BE): các nhóm tuổi không gồm đợt ký. */
export const overdueBucketsSchema = z.object({
  currency: z.string(),
  notYetDue: money,
  overdue1To30: money,
  overdue31To60: money,
  overdue61To90: money,
  overdueOver90: money,
  overdue: money,
});

export const accountingHomeSchema = z.object({
  from: z.string(),
  to: z.string(),
  asOf: z.string(),
  cashFlow: z.array(cashFlowSchema),
  overdueBuckets: z.array(overdueBucketsSchema),
});

/* ── Sổ thu tiền (`GET /reports/accounting/receipts-book`) ───────────── */

export const paidLineSchema = z.object({
  installmentId: z.string(),
  seq: z.number().int(),
  name: text,
  contractNumber: text,
  orderNumber: text,
  amount: money,
});

export const receiptsBookRowSchema = z.object({
  id: z.string(),
  receivedOn: z.string(),
  reference: z.string(),
  customerId: text,
  customerCode: text,
  customerName: text,
  amount: money,
  currency: z.string(),
  /** SEPAY khi còn nguồn gốc giao dịch ngân hàng (K2); UNSPECIFIED: phiếu nhập tay không lưu phương thức. */
  source: z.string(),
  sepayId: text,
  bankReference: text,
  lines: z.array(paidLineSchema),
  recordedByName: text,
  status: z.string(),
  voidedAt: text,
});

export const receiptsBookSchema = z.object({
  from: z.string(),
  to: z.string(),
  rows: bePageSchema(receiptsBookRowSchema),
  /** Theo tiền tệ, chỉ phiếu RECORDED. */
  totals: z.array(
    z.object({ currency: z.string(), recordedCount: z.number().int(), recordedAmount: money }),
  ),
});

/* ── Sổ công nợ theo khách (`GET /reports/accounting/customer-ledger`) ─ */

export const debtEventSchema = z.object({
  /** null = BE không còn giữ ngày gốc của chứng từ (liệt kê riêng, không số dư). */
  date: text,
  key: z.string(),
  installmentId: text,
  currency: z.string(),
  kind: z.string(),
  reference: text,
  contractNumber: text,
  orderNumber: text,
  seq: z.number().int().nullish(),
  name: text,
  amount: z.number().nullish(),
  /** false: chứng từ chỉ để tham khảo (đợt trước giao, quyết toán, hoàn tiền) — nợ / có bằng 0. */
  affectsOwed: z.boolean(),
});

export const ledgerRowSchema = z.object({
  evidence: debtEventSchema,
  debit: money,
  credit: money,
  runningBalance: money,
});

export const ledgerBalanceSchema = z.object({
  currency: z.string(),
  opening: money,
  debits: money,
  credits: money,
  closing: money,
});

export const customerLedgerSchema = z.object({
  customerId: z.string(),
  customerCode: text,
  customerName: text,
  from: z.string(),
  to: z.string(),
  rows: bePageSchema(ledgerRowSchema),
  balances: z.array(ledgerBalanceSchema),
  undatedEvidence: z.array(debtEventSchema),
});

/* ── Tuổi nợ (`GET /reports/accounting/ageing`) ─────────────────────── */

export const ageingRowSchema = z.object({
  /** Dòng tổng (`totals`) không có khách. */
  customerId: text,
  customerCode: text,
  customerName: text,
  currency: z.string(),
  notYetDue: money,
  overdue1To30: money,
  overdue31To60: money,
  overdue61To90: money,
  overdueOver90: money,
  signingUnpaid: money,
  signingOverdue: money,
  totalOwed: money,
});

export const ageingReportSchema = z.object({
  asOf: z.string(),
  rows: bePageSchema(ageingRowSchema),
  totals: z.array(ageingRowSchema),
});
