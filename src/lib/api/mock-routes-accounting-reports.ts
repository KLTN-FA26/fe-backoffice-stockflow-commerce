/**
 * Mock routes — công nợ phải thu và báo cáo kế toán (BE `ReceivablesReportController`, `AccountingReportController`,
 * BE #646). Số tính từ store thanh toán mock (`mock-accounting-reports.ts`), nên khớp nhau như ở BE:
 *
 * - GET /reports/receivables?customerId&search&overdueOnly&page&size     `reporting-receivables:READ`
 * - GET /reports/accounting/home?from&to                                 `reporting-accounting:READ`
 * - GET /reports/accounting/receipts-book?from&to&customerId&status&page&size (+ /export)
 * - GET /reports/accounting/customer-ledger?customerId&from&to&page&size (+ /export)
 * - GET /reports/accounting/ageing?customerId&page&size                 (+ /export)
 *   JSON: `reporting-accounting:READ`; /export: `reporting-accounting:EXPORT` (tệp như các export mock khác).
 *
 * Kỳ: `to` mặc định hôm nay, `from` mặc định ngày 1 tháng của `to`; `to` sau hôm nay → 400 như BE.
 */

import { registerMockRoute } from "./mock-adapter";
import {
  debtEvents,
  daysBetween,
  forecast,
  paymentCustomerRef,
  projectLedger,
  reachedIn,
  receivableLines,
  receivableTotals,
} from "./mock-accounting-reports";
import { findMockCustomer } from "./mock-customer-store";
import { mockInstallments, mockReceipts, mockToday } from "./mock-payment-store";
import { fail, ok, pageOf, queryOf } from "./mock-route-utils";
import { can, forbidden } from "./mock-routes-payment";

import type { ReceivableLine } from "./mock-accounting-reports";
import type { MockReceipt } from "./mock-payment-store";
import type { MockResponseShape } from "./mock-route-utils";
import type { AxiosRequestConfig } from "axios";

const READ = "reporting-accounting:READ";
const EXPORT = "reporting-accounting:EXPORT";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_PERIOD_DAYS = 366;

const invalid = (field: string, message: string) =>
  fail(400, "VALIDATION_FAILED", message, [{ field, message }]);

function paging(q: URLSearchParams) {
  return { page: Number(q.get("page") ?? 0), size: Number(q.get("size") ?? 20) };
}

/** BE `AccountingReportService.period`. */
function periodOf(q: URLSearchParams): { from: string; to: string } | MockResponseShape {
  const today = mockToday();
  const to = q.get("to") ?? today;
  const from = q.get("from") ?? `${to.slice(0, 7)}-01`;
  if (to > today) return invalid("to", "Period ends after today");
  if (from > to) return invalid("from", "Period starts after it ends");
  if (daysBetween(from, to) + 1 > MAX_PERIOD_DAYS)
    return invalid("to", `A period is at most ${MAX_PERIOD_DAYS} days`);
  return { from, to };
}
const isError = (value: object): value is MockResponseShape => "status" in value;

/** Tệp Excel mock: cùng cách các export mock khác (bảng dạng chữ, đúng loại tệp và tên tệp). */
function file(name: string, header: string[], rows: (string | number | null)[][]) {
  const body = [header, ...rows].map((row) => row.map((cell) => cell ?? "").join(",")).join("\n");
  return {
    status: 200,
    data: new Blob([body], { type: XLSX }),
    headers: {
      "content-type": XLSX,
      "content-disposition": `attachment; filename="${name}-mock.xlsx"`,
    },
  };
}

/* ── Công nợ phải thu ────────────────────────────────────────────────── */

async function receivableRow(line: ReceivableLine) {
  const customer = await paymentCustomerRef(line.customerId);
  const exposure = line.receivable + line.committedNotReached;
  return {
    ...line,
    customerCode: customer?.code ?? null,
    customerName: customer?.name ?? null,
    totalOwed: line.receivable + line.signingUnpaid,
    overdueForCreditCheck: line.overdue + line.signingOverdue,
    exposure,
    creditUsed: exposure,
    creditLimit: customer?.creditLimit ?? null,
  };
}

/** Dòng công nợ khớp bộ lọc, quá hạn nhiều nhất trước (quá hạn + quá hạn đợt ký) như BE. */
async function receivableRows(q: URLSearchParams) {
  const customerId = q.get("customerId");
  const search = q.get("search")?.trim().toLowerCase() ?? "";
  const overdueOnly = q.get("overdueOnly") === "true";
  const rows = await Promise.all(receivableLines().map(receivableRow));
  return rows
    .filter(
      (r) =>
        (!customerId || r.customerId === customerId) &&
        (!search ||
          (r.customerName ?? "").toLowerCase().includes(search) ||
          (r.customerCode ?? "").toLowerCase().includes(search)) &&
        (!overdueOnly || r.overdue > 0 || r.signingOverdue > 0),
    )
    .sort((a, b) => b.overdueForCreditCheck - a.overdueForCreditCheck);
}

/* ── Sổ thu tiền ─────────────────────────────────────────────────────── */

async function receiptRow(r: MockReceipt) {
  const customer = await paymentCustomerRef(r.customerId);
  return {
    id: r.receiptId,
    receivedOn: r.receivedOn,
    reference: r.reference,
    customerId: r.customerId,
    customerCode: customer?.code ?? null,
    customerName: customer?.name ?? null,
    amount: r.amount,
    currency: r.currency,
    source: r.bankTransactionId ? "SEPAY" : "UNSPECIFIED",
    sepayId: r.providerTransactionId,
    bankReference: r.bankReference,
    lines: r.lines.map((line) => {
      const i = mockInstallments().find((x) => x.installmentId === line.installmentId);
      return {
        installmentId: line.installmentId,
        seq: i?.seq ?? 0,
        name: i?.name ?? null,
        contractNumber: i?.contractNumber ?? null,
        orderNumber: i?.orderNumber ?? null,
        amount: line.amount,
      };
    }),
    recordedByName: r.recordedByName,
    status: r.status,
    voidedAt: r.voidedAt,
  };
}

async function receiptsBook(q: URLSearchParams) {
  const period = periodOf(q);
  if (isError(period)) return period;
  const customerId = q.get("customerId");
  const status = q.get("status");
  if (status && !["RECORDED", "VOIDED"].includes(status))
    return invalid("status", "Status must be RECORDED or VOIDED");
  if (customerId && !(await customerKnown(customerId)))
    return fail(404, "CUSTOMER_NOT_FOUND", "Customer not found");
  const rows = await Promise.all(
    [...mockReceipts()]
      .filter(
        (r) =>
          r.receivedOn >= period.from &&
          r.receivedOn <= period.to &&
          (!customerId || r.customerId === customerId) &&
          (!status || r.status === status),
      )
      .sort(
        (a, b) =>
          b.receivedOn.localeCompare(a.receivedOn) || a.reference.localeCompare(b.reference),
      )
      .map(receiptRow),
  );
  const currencies = [...new Set(rows.map((r) => r.currency))].sort();
  const totals = currencies.map((currency) => {
    const recorded = rows.filter((r) => r.currency === currency && r.status === "RECORDED");
    return {
      currency,
      recordedCount: recorded.length,
      recordedAmount: recorded.reduce((sum, r) => sum + r.amount, 0),
    };
  });
  return { ...period, rows, totals };
}

/* ── Sổ công nợ ──────────────────────────────────────────────────────── */

/** Khách có thật: khách của danh sách khách hàng hoặc khách của đơn mock (store thanh toán). */
async function customerKnown(customerId: string) {
  return findMockCustomer(customerId) !== null || (await paymentCustomerRef(customerId)) !== null;
}

async function customerLedger(q: URLSearchParams) {
  const customerId = q.get("customerId");
  if (!customerId) return invalid("customerId", "A customer is required");
  const period = periodOf(q);
  if (isError(period)) return period;
  const listed = findMockCustomer(customerId);
  const ref = await paymentCustomerRef(customerId);
  if (!listed && !ref) return fail(404, "CUSTOMER_NOT_FOUND", "Customer not found");
  return {
    customerId,
    customerCode: ref?.code ?? null,
    customerName: ref?.name ?? listed?.fullName ?? null,
    ...period,
    ...projectLedger(debtEvents(customerId), period.from, period.to),
  };
}

/* ── Tuổi nợ ─────────────────────────────────────────────────────────── */

const ageingRow = (r: Awaited<ReturnType<typeof receivableRow>>) => ({
  customerId: r.customerId,
  customerCode: r.customerCode,
  customerName: r.customerName,
  currency: r.currency,
  notYetDue: r.notYetDue,
  overdue1To30: r.overdue1To30,
  overdue31To60: r.overdue31To60,
  overdue61To90: r.overdue61To90,
  overdueOver90: r.overdueOver90,
  signingUnpaid: r.signingUnpaid,
  signingOverdue: r.signingOverdue,
  totalOwed: r.totalOwed,
});

async function ageing(q: URLSearchParams) {
  const customerId = q.get("customerId");
  const lines = receivableLines().filter((l) => !customerId || l.customerId === customerId);
  const rows = (await Promise.all(lines.map(receivableRow))).map(ageingRow);
  const totals = receivableTotals(lines).map((t) => ({
    customerId: null,
    customerCode: "TOTAL",
    customerName: null,
    currency: t.currency,
    notYetDue: t.notYetDue,
    overdue1To30: t.overdue1To30,
    overdue31To60: t.overdue31To60,
    overdue61To90: t.overdue61To90,
    overdueOver90: t.overdueOver90,
    signingUnpaid: t.signingUnpaid,
    signingOverdue: t.signingOverdue,
    totalOwed: t.totalOwed,
  }));
  return { asOf: mockToday(), rows, totals };
}

/* ── Trang chủ dòng tiền ─────────────────────────────────────────────── */

function home(q: URLSearchParams) {
  const period = periodOf(q);
  if (isError(period)) return period;
  const today = mockToday();
  const totals = receivableTotals(receivableLines(today));
  const events = debtEvents();
  const balances = projectLedger(events, period.from, period.to).balances;
  const recorded = mockReceipts().filter(
    (r) => r.status === "RECORDED" && r.receivedOn >= period.from && r.receivedOn <= period.to,
  );
  const currencies = [
    ...new Set([
      "VND",
      ...recorded.map((r) => r.currency),
      ...totals.map((t) => t.currency),
      ...balances.map((b) => b.currency),
    ]),
  ].sort();
  const days = daysBetween(period.from, period.to) + 1;
  const cashFlow = currencies.map((currency) => {
    const paid = recorded.filter((r) => r.currency === currency);
    const due = forecast(currency, today);
    // Kỳ tới hôm nay: đúng tổng khách đang nợ của công nợ phải thu; kỳ cũ: số cuối kỳ của sổ công nợ
    const end =
      period.to === today
        ? (totals.find((t) => t.currency === currency)?.totalOwed ?? 0)
        : (balances.find((b) => b.currency === currency)?.closing ?? 0);
    const reached = reachedIn(events, currency, period.from, period.to);
    return {
      currency,
      collected: paid.reduce((sum, r) => sum + r.amount, 0),
      collectedCount: paid.length,
      expectedNext7Days: due.next7Days,
      expectedNext30Days: due.next30Days,
      beforeDeliveryWaiting: due.beforeDeliveryWaiting,
      dueCounts: { dueIncludingOverdue: due.dueIncludingOverdue, overdueSubset: due.overdue },
      periodEndTotalOwed: end,
      reachedInPeriod: reached,
      dso: reached === 0 ? null : Math.round((end * days * 10_000) / reached) / 10_000,
    };
  });
  return { ...period, asOf: today, cashFlow, overdueBuckets: totals };
}

/* ── Đăng ký ─────────────────────────────────────────────────────────── */

type Report = (q: URLSearchParams) => Promise<object> | object;

/** JSON của một báo cáo, sau quyền đọc; lỗi nghiệp vụ (400 / 404) trả nguyên. */
const reportRoute = (report: Report) => async (config: AxiosRequestConfig) => {
  if (!(await can(READ))) return forbidden();
  const q = queryOf(config);
  const result = await report(q);
  if (isError(result)) return result;
  if ("rows" in result && Array.isArray(result.rows)) {
    const { page, size } = paging(q);
    return ok({ ...result, rows: pageOf(result.rows, page, size) });
  }
  return ok(result);
};

export function registerAccountingReportMockRoutes(): void {
  registerMockRoute("GET", "/reports/receivables", async (config) => {
    if (!(await can("reporting-receivables:READ"))) return forbidden();
    const q = queryOf(config);
    const rows = await receivableRows(q);
    const { page, size } = paging(q);
    const lines = receivableLines().filter((l) => rows.some((r) => r.customerId === l.customerId));
    return ok({
      asOf: mockToday(),
      rows: pageOf(rows, page, size),
      totals: receivableTotals(lines),
    });
  });

  registerMockRoute("GET", "/reports/accounting/home", reportRoute(home));
  registerMockRoute("GET", "/reports/accounting/receipts-book", reportRoute(receiptsBook));
  registerMockRoute("GET", "/reports/accounting/customer-ledger", reportRoute(customerLedger));
  registerMockRoute("GET", "/reports/accounting/ageing", reportRoute(ageing));

  registerMockRoute("GET", "/reports/accounting/receipts-book/export", async (config) => {
    if (!(await can(EXPORT))) return forbidden();
    const result = await receiptsBook(queryOf(config));
    if (isError(result)) return result;
    return file(
      "receipts-book",
      ["Ngày thu", "Số phiếu", "Mã khách", "Khách hàng", "Số tiền", "Tiền tệ", "Trạng thái"],
      result.rows.map((r) => [
        r.receivedOn,
        r.reference,
        r.customerCode,
        r.customerName,
        r.amount,
        r.currency,
        r.status,
      ]),
    );
  });
  registerMockRoute("GET", "/reports/accounting/customer-ledger/export", async (config) => {
    if (!(await can(EXPORT))) return forbidden();
    const result = await customerLedger(queryOf(config));
    if (isError(result)) return result;
    return file(
      "customer-ledger",
      ["Ngày", "Loại", "Chứng từ", "Nợ", "Có", "Dư nợ"],
      result.rows.map((r) => [
        r.evidence.date,
        r.evidence.kind,
        r.evidence.reference,
        r.debit,
        r.credit,
        r.runningBalance,
      ]),
    );
  });
  registerMockRoute("GET", "/reports/accounting/ageing/export", async (config) => {
    if (!(await can(EXPORT))) return forbidden();
    const result = await ageing(queryOf(config));
    return file(
      "ageing",
      ["Mã khách", "Khách hàng", "Chưa quá hạn", "1-30", "31-60", "61-90", "> 90", "Tổng nợ"],
      [...result.rows, ...result.totals].map((r) => [
        r.customerCode,
        r.customerName,
        r.notYetDue,
        r.overdue1To30,
        r.overdue31To60,
        r.overdue61To90,
        r.overdueOver90,
        r.totalOwed,
      ]),
    );
  });
}
