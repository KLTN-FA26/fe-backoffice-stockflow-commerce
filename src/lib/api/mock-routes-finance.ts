/**
 * Mock routes — công nợ phải thu và màn tài chính (BE `ReceivablesReportController`, `FinanceReportController`, BE #646).
 * Số tính từ store thanh toán mock theo cùng điều kiện với BE, nên ô và danh sách sau ô cộng lại bằng nhau:
 *
 * - GET /reports/receivables?customerId&search&overdueOnly&page&size   `reporting-receivables:READ`
 * - GET /reports/finance/overview?from&to                              `reporting-finance:READ`
 * - GET /reports/finance/installments?set&customerId&contractId&page&size&sort
 *
 * Mock không có hoá đơn điện tử đã lập hay chuyến thuê xe trong store thanh toán: doanh thu, hoá đơn và chi trả là 0.
 */

import { registerMockRoute } from "./mock-adapter";
import { paymentCustomerRef } from "./mock-payment-customers";
import {
  mockInstallments,
  mockReceipts,
  mockToday,
  outstandingOf,
  statusOf,
} from "./mock-payment-store";
import { fail, ok, pageOf, queryOf } from "./mock-route-utils";
import { mockUnmatchedBankTotal } from "./mock-routes-bank-transactions";
import { mockCreditRemainingOf } from "./mock-routes-customer-credits";
import { can, forbidden } from "./mock-routes-payment";

import type { MockInstallment } from "./mock-payment-store";
import type { FinanceInstallmentSet } from "@/constants/finance-report";
import type { AxiosRequestConfig } from "axios";

const FINANCE_READ = "reporting-finance:READ";
const DUE_SOON_DAYS = 7;
const EXPECTED_DAYS = 30;
const FEE_MILESTONES = ["CANCELLATION_FEE", "FAILED_TRIP_FEE", "ADDRESS_CHANGE_FEE"];

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const plusDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const vnDay = (instant: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(instant));

function paging(q: URLSearchParams) {
  return { page: Number(q.get("page") ?? 0), size: Number(q.get("size") ?? 20) };
}

/* ── Công nợ phải thu ────────────────────────────────────────────────── */

interface ReceivableLine {
  customerId: string;
  currency: string;
  receivable: number;
  notYetDue: number;
  overdue1To30: number;
  overdue31To60: number;
  overdue61To90: number;
  overdueOver90: number;
  overdue: number;
  committedNotReached: number;
  signingOverdue: number;
  signingUnpaid: number;
  oldestDueDate: string | null;
  openItems: number;
}

const MONEY_FIELDS = [
  "receivable",
  "notYetDue",
  "overdue1To30",
  "overdue31To60",
  "overdue61To90",
  "overdueOver90",
  "overdue",
  "committedNotReached",
  "signingOverdue",
  "signingUnpaid",
] as const;

function emptyLine(customerId: string, currency: string): ReceivableLine {
  return {
    customerId,
    currency,
    ...(Object.fromEntries(MONEY_FIELDS.map((field) => [field, 0])) as Record<
      (typeof MONEY_FIELDS)[number],
      number
    >),
    oldestDueDate: null,
    openItems: 0,
  };
}

function addReceivable(line: ReceivableLine, i: MockInstallment, owed: number, today: string) {
  line.receivable += owed;
  line.openItems += 1;
  if (i.dueDate !== null && (line.oldestDueDate === null || i.dueDate < line.oldestDueDate))
    line.oldestDueDate = i.dueDate;
  const late = i.dueDate === null ? 0 : daysBetween(i.dueDate, today);
  if (late <= 0) line.notYetDue += owed;
  else if (late <= 30) line.overdue1To30 += owed;
  else if (late <= 60) line.overdue31To60 += owed;
  else if (late <= 90) line.overdue61To90 += owed;
  else line.overdueOver90 += owed;
  if (late > 0) line.overdue += owed;
}

/**
 * Một dòng mỗi khách và tiền tệ còn nợ (phải thu hoặc đợt ký chưa trả), như BE `ReceivablesAdapter`. Đợt trước giao
 * không bao giờ ở đây (thu trước khi hàng rời kho).
 */
function receivableLines(today = mockToday()): ReceivableLine[] {
  const lines = new Map<string, ReceivableLine>();
  for (const i of mockInstallments()) {
    const owed = outstandingOf(i);
    if (statusOf(i) === "CANCELLED" || owed <= 0) continue;
    const key = `${i.customerId}|${i.currency}`;
    const line = lines.get(key) ?? emptyLine(i.customerId, i.currency);
    if (FEE_MILESTONES.includes(i.milestone)) addReceivable(line, i, owed, today);
    else if (i.milestone === "AFTER_DELIVERY") {
      if (i.reachedAt) addReceivable(line, i, owed, today);
      else line.committedNotReached += owed;
    } else if (i.milestone === "ON_SIGNING" && i.reachedAt) {
      line.signingUnpaid += owed;
      if (i.dueDate !== null && i.dueDate < today) line.signingOverdue += owed;
    }
    lines.set(key, line);
  }
  return [...lines.values()].filter((l) => l.receivable > 0 || l.signingUnpaid > 0);
}

/** BE `ReceivableTotals.of`: tổng các cột theo tiền tệ trên MỌI dòng khớp bộ lọc (không chỉ trang đang xem). */
function receivableTotals(rows: readonly ReceivableLine[]) {
  const byCurrency = new Map<string, Record<string, number | string>>();
  for (const row of rows) {
    const total = byCurrency.get(row.currency) ?? {
      currency: row.currency,
      customers: 0,
      totalOwed: 0,
      ...Object.fromEntries(MONEY_FIELDS.map((field) => [field, 0])),
    };
    for (const field of MONEY_FIELDS) total[field] = Number(total[field]) + row[field];
    total.customers = Number(total.customers) + 1;
    total.totalOwed = Number(total.receivable) + Number(total.signingUnpaid);
    byCurrency.set(row.currency, total);
  }
  return [...byCurrency.values()].sort((a, b) =>
    String(a.currency).localeCompare(String(b.currency)),
  );
}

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
    // P8 (TT-12): khoản trừ còn lại — không trừ vào số nợ nào
    creditRemaining: mockCreditRemainingOf(line.customerId),
  };
}

async function receivables(config: AxiosRequestConfig) {
  if (!(await can("reporting-receivables:READ"))) return forbidden();
  const q = queryOf(config);
  const customerId = q.get("customerId");
  const search = q.get("search")?.trim().toLowerCase() ?? "";
  const overdueOnly = q.get("overdueOnly") === "true";
  const all = await Promise.all(receivableLines().map(receivableRow));
  const rows = all
    .filter(
      (r) =>
        (!customerId || r.customerId === customerId) &&
        (!search ||
          (r.customerName ?? "").toLowerCase().includes(search) ||
          (r.customerCode ?? "").toLowerCase().includes(search)) &&
        (!overdueOnly || r.overdue > 0 || r.signingOverdue > 0),
    )
    .sort((a, b) =>
      q.get("sort") === "exposure,desc"
        ? b.exposure - a.exposure
        : b.overdueForCreditCheck - a.overdueForCreditCheck,
    );
  const { page, size } = paging(q);
  return ok({ asOf: mockToday(), rows: pageOf(rows, page, size), totals: receivableTotals(rows) });
}

/* ── Tập đợt của màn tài chính: cùng điều kiện với BE `FinanceFiguresAdapter.condition` ──── */

/** Mọi đợt / khoản phí còn nợ, VND. */
const open = (i: MockInstallment) =>
  !["PAID", "CANCELLED"].includes(statusOf(i)) && outstandingOf(i) > 0 && i.currency === "VND";
const receivable = (i: MockInstallment) =>
  open(i) &&
  (FEE_MILESTONES.includes(i.milestone) || (i.milestone === "AFTER_DELIVERY" && !!i.reachedAt));
/** `payment.installment_is_overdue`: hạn trước hôm nay, chưa trả đủ. */
const overdue = (i: MockInstallment, today: string) => i.dueDate !== null && i.dueDate < today;
const age = (i: MockInstallment, today: string) =>
  i.dueDate === null ? null : daysBetween(i.dueDate, today);
const beforeDeliveryReached = (i: MockInstallment) =>
  i.milestone === "BEFORE_DELIVERY" && i.reachedAt !== null;
const dueWithin = (i: MockInstallment, today: string, days: number) =>
  (i.dueDate !== null && i.dueDate >= today && i.dueDate <= plusDays(today, days)) ||
  beforeDeliveryReached(i);
const aged = (i: MockInstallment, today: string, from: number, to: number) => {
  const days = age(i, today);
  return receivable(i) && days !== null && days >= from && days <= to;
};

const SETS: Record<FinanceInstallmentSet, (i: MockInstallment, today: string) => boolean> = {
  OPEN: open,
  OVERDUE: (i, today) => open(i) && overdue(i, today),
  DUE_SOON: (i, today) => open(i) && dueWithin(i, today, DUE_SOON_DAYS),
  OVERDUE_RECEIVABLE: (i, today) => receivable(i) && (age(i, today) ?? 0) >= 1,
  NOT_YET_DUE: (i, today) => receivable(i) && (age(i, today) ?? 0) <= 0,
  OVERDUE_1_30: (i, today) => aged(i, today, 1, 30),
  OVERDUE_31_60: (i, today) => aged(i, today, 31, 60),
  OVERDUE_61_90: (i, today) => aged(i, today, 61, 90),
  OVERDUE_OVER_90: (i, today) => aged(i, today, 91, Number.MAX_SAFE_INTEGER),
  DUE_30: (i, today) => open(i) && dueWithin(i, today, EXPECTED_DAYS),
  // Test của OVERDUE hoặc của DUE_SOON, mỗi đợt một lần
  DUE_OR_OVERDUE: (i, today) =>
    open(i) && (overdue(i, today) || dueWithin(i, today, DUE_SOON_DAYS)),
};

function figure(rows: readonly MockInstallment[]) {
  return {
    amount: rows.reduce((sum, i) => sum + outstandingOf(i), 0),
    items: rows.length,
    customers: new Set(rows.map((i) => i.customerId)).size,
  };
}

const inSet = (set: FinanceInstallmentSet, today: string) =>
  mockInstallments().filter((i) => SETS[set](i, today));

/**
 * Ngày tạo đợt (BE `created_at`): mock không lưu, nên lấy ngày sớm nhất một đợt của cùng hợp đồng tới mốc (ngày ký), hoặc
 * hạn của chính đợt. Chỉ dùng cho mẫu số của DSO.
 */
function createdOn(i: MockInstallment): string | null {
  const reached = mockInstallments()
    .filter((x) => x.contractId === i.contractId && x.reachedAt)
    .map((x) => vnDay(x.reachedAt!))
    .sort();
  return reached[0] ?? i.dueDate;
}

async function overview(config: AxiosRequestConfig) {
  if (!(await can(FINANCE_READ))) return forbidden();
  const q = queryOf(config);
  const today = mockToday();
  const to = q.get("to") ?? today;
  const from = q.get("from") ?? `${to.slice(0, 7)}-01`;
  if (from > to)
    return fail(400, "VALIDATION_FAILED", "Period starts after it ends", [
      { field: "from", message: "Period starts after it ends" },
    ]);
  const received = mockReceipts().filter(
    (r) => r.status === "RECORDED" && r.receivedOn >= from && r.receivedOn <= to,
  );
  const periodDays = daysBetween(from, to) + 1;
  const receivedByDay = Array.from({ length: periodDays }, (_, n) => {
    const date = plusDays(from, n);
    const day = received.filter((r) => r.receivedOn === date);
    return { date, amount: day.reduce((sum, r) => sum + r.amount, 0), count: day.length };
  });
  const raisedRows = mockInstallments().filter((i) => {
    const day = createdOn(i);
    return i.currency === "VND" && day !== null && day >= from && day <= to;
  });
  const raised = {
    amount: raisedRows.reduce((sum, i) => sum + i.amount, 0),
    count: raisedRows.length,
  };
  const openFigure = figure(inSet("OPEN", today));
  // BE `FinanceReportService.dso`: chỉ khi kỳ kết thúc hôm nay và kỳ có tạo nợ; một chữ số thập phân
  const dsoDays =
    to === today && raised.amount > 0
      ? Math.round((openFigure.amount * periodDays * 10) / raised.amount) / 10
      : null;
  const bucket = (set: FinanceInstallmentSet) => figure(inSet(set, today)).amount;
  return ok({
    asOf: today,
    from,
    to,
    currency: "VND",
    overdue: figure(inSet("OVERDUE", today)),
    dueSoon: { ...figure(inSet("DUE_SOON", today)), days: DUE_SOON_DAYS },
    open: openFigure,
    overdueReceivable: figure(inSet("OVERDUE_RECEIVABLE", today)),
    aging: {
      notYetDue: bucket("NOT_YET_DUE"),
      overdue1To30: bucket("OVERDUE_1_30"),
      overdue31To60: bucket("OVERDUE_31_60"),
      overdue61To90: bucket("OVERDUE_61_90"),
      overdueOver90: bucket("OVERDUE_OVER_90"),
    },
    unmatched: mockUnmatchedBankTotal(),
    received: { amount: received.reduce((sum, r) => sum + r.amount, 0), count: received.length },
    receivedByDay,
    revenue: { amountExcludingTax: 0, count: 0 },
    einvoices: {
      issued: 0,
      stuck: 0,
      stuckSince: null,
      rejected: 0,
      issuedLate: 0,
      signatureInvalid: 0,
    },
    vehicleCost: { amount: 0, trips: 0 },
    dueNext30: { ...figure(inSet("DUE_30", today)), days: EXPECTED_DAYS },
    dueOrOverdue: figure(inSet("DUE_OR_OVERDUE", today)),
    dso: { days: dsoDays, raised, periodDays },
  });
}

const SORT_KEYS: Record<string, (i: MockInstallment, today: string) => number | string> = {
  dueDate: (i) => i.dueDate ?? "",
  outstanding: (i) => outstandingOf(i),
  daysOverdue: (i, today) => age(i, today) ?? -Infinity,
};

async function installments(config: AxiosRequestConfig) {
  if (!(await can(FINANCE_READ))) return forbidden();
  const q = queryOf(config);
  const set = (q.get("set") ?? "OPEN") as FinanceInstallmentSet;
  if (!(set in SETS))
    return fail(400, "VALIDATION_FAILED", "Unknown set", [
      { field: "set", message: "Unknown set" },
    ]);
  const today = mockToday();
  const customerId = q.get("customerId");
  const contractId = q.get("contractId");
  const matching = inSet(set, today).filter(
    (i) =>
      (!customerId || i.customerId === customerId) && (!contractId || i.contractId === contractId),
  );
  const [key, dir] = (q.get("sort") ?? "").split(",");
  const pick = SORT_KEYS[key ?? ""];
  const sorted = pick
    ? [...matching].sort((a, b) => {
        const [x, y] = [pick(a, today), pick(b, today)];
        return (x < y ? -1 : x > y ? 1 : 0) * (dir === "desc" ? -1 : 1);
      })
    : matching;
  const rows = await Promise.all(
    sorted.map(async (i) => {
      const days = age(i, today);
      return {
        id: i.installmentId,
        customerId: i.customerId,
        customerName: (await paymentCustomerRef(i.customerId))?.name ?? null,
        contractId: i.contractId,
        contractNumber: i.contractNumber,
        orderId: i.orderId,
        orderNumber: i.orderNumber,
        name: i.name,
        milestone: i.milestone,
        status: statusOf(i),
        amount: i.amount,
        outstanding: outstandingOf(i),
        dueDate: i.dueDate,
        daysOverdue: days !== null && days > 0 ? days : null,
        blocksHandover: beforeDeliveryReached(i),
      };
    }),
  );
  const { page, size } = paging(q);
  return ok({ rows: pageOf(rows, page, size), totals: figure(matching) });
}

export function registerFinanceMockRoutes(): void {
  registerMockRoute("GET", "/reports/receivables", receivables);
  registerMockRoute("GET", "/reports/finance/overview", overview);
  registerMockRoute("GET", "/reports/finance/installments", installments);
}
