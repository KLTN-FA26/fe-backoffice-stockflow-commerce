/**
 * Mock báo cáo kế toán — logic THUẦN trên store thanh toán mock (`mock-payment-store`), không đăng ký route (route:
 * `mock-routes-accounting-reports.ts`). Cùng cách tính với BE #646 để các số khớp nhau như ở BE:
 *
 * - Công nợ phải thu (`CustomerReceivable`): đợt sau giao đã đến mốc + khoản phí còn nợ, chia tuổi theo ngày hạn; đợt khi
 *   ký chưa trả đứng riêng (`signingUnpaid`, `signingOverdue`); tổng khách đang nợ = phải thu + đợt ký chưa trả.
 * - Sổ công nợ (`AccountingLedger.project`): chứng từ theo ngày — đến mốc, phiếu thu, huỷ phiếu, giảm trừ, huỷ đợt (tính nợ
 *   trừ đợt trước giao), quyết toán và hoàn tiền (chỉ tham khảo). Đầu kỳ + phát sinh nợ − phát sinh có = cuối kỳ, và
 *   cuối kỳ tại hôm nay = tổng khách đang nợ của công nợ phải thu.
 * - Trang chủ (`AccountingReportService.home`): tuổi nợ = đúng `totals` của công nợ phải thu.
 */

import {
  mockInstallments,
  mockOrderRefunds,
  mockReceipts,
  mockRefundRecords,
  mockToday,
  outstandingOf,
  statusOf,
} from "./mock-payment-store";
import { mockCustomerUuid } from "./mock-routes-orders-store";

import type { MockInstallment } from "./mock-payment-store";

/* ── Khách của các đơn mock ──────────────────────────────────────────── */

/** Hạn mức đã duyệt của vài khách (mock-only); khách khác chưa được cấp hạn mức. */
const CREDIT_LIMITS: Readonly<Record<string, number>> = {
  "CUS-0007": 100_000_000,
  "CUS-0009": 200_000_000,
  "CUS-0012": 150_000_000,
};

export interface PaymentCustomerRef {
  code: string;
  name: string;
  creditLimit: number | null;
}

/**
 * Mã + tên khách của đơn mock (`CUS-00xx` của mock-data) theo id UUID mà store thanh toán dùng — như BE kèm sẵn mã / tên
 * khách trên dòng báo cáo. null: không phải khách của đơn mock.
 */
export async function paymentCustomerRef(customerId: string): Promise<PaymentCustomerRef | null> {
  const { customers } = await import("@/lib/mock-data");
  const found = customers.find((c) => mockCustomerUuid(c.customerId) === customerId);
  return found
    ? {
        code: found.customerId,
        name: found.fullName,
        creditLimit: CREDIT_LIMITS[found.customerId] ?? null,
      }
    : null;
}

/* ── Ngày ────────────────────────────────────────────────────────────── */

/** Ngày giờ VN (`YYYY-MM-DD`) của một Instant. */
export const vnDay = (instant: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(instant));

const DAY_MS = 86_400_000;
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
export const plusDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/* ── Công nợ phải thu ────────────────────────────────────────────────── */

const FEE_MILESTONES = ["CANCELLATION_FEE", "FAILED_TRIP_FEE"];

export interface ReceivableLine {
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

function emptyLine(customerId: string, currency: string): ReceivableLine {
  return {
    customerId,
    currency,
    receivable: 0,
    notYetDue: 0,
    overdue1To30: 0,
    overdue31To60: 0,
    overdue61To90: 0,
    overdueOver90: 0,
    overdue: 0,
    committedNotReached: 0,
    signingOverdue: 0,
    signingUnpaid: 0,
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
 * không bao giờ ở đây (thu trước khi hàng rời kho, không có hạn theo ngày).
 */
export function receivableLines(today = mockToday()): ReceivableLine[] {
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

export type ReceivableTotals = Record<(typeof MONEY_FIELDS)[number], number> & {
  currency: string;
  customers: number;
  totalOwed: number;
};

/** BE `ReceivableTotals.of`: tổng các cột theo tiền tệ trên MỌI dòng (không chỉ trang đang xem). */
export function receivableTotals(rows: readonly ReceivableLine[]): ReceivableTotals[] {
  const byCurrency = new Map<string, ReceivableTotals>();
  for (const row of rows) {
    const total =
      byCurrency.get(row.currency) ??
      ({
        currency: row.currency,
        customers: 0,
        totalOwed: 0,
        ...Object.fromEntries(MONEY_FIELDS.map((field) => [field, 0])),
      } as ReceivableTotals);
    for (const field of MONEY_FIELDS) total[field] += row[field];
    total.customers += 1;
    total.totalOwed = total.receivable + total.signingUnpaid;
    byCurrency.set(row.currency, total);
  }
  return [...byCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}

/* ── Chứng từ công nợ và sổ công nợ ──────────────────────────────────── */

export const DEBT_KINDS = [
  "CHARGE",
  "RECEIPT",
  "RECEIPT_VOIDED",
  "REDUCTION",
  "CANCELLED",
  "SETTLEMENT",
  "REFUND",
] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];

export interface DebtEvent {
  date: string | null;
  key: string;
  installmentId: string | null;
  currency: string;
  kind: DebtKind;
  reference: string | null;
  contractNumber: string | null;
  orderNumber: string | null;
  seq: number | null;
  name: string | null;
  amount: number;
  /** false: đợt trước giao, quyết toán, hoàn tiền — chỉ để tham khảo, không đổi nợ. */
  affectsOwed: boolean;
}

/** Ngày quyết toán của đơn (giảm trừ / huỷ đợt mang ngày này); null khi đơn chưa quyết toán. */
function settledOn(orderId: string): string | null {
  const settlement = mockOrderRefunds().find((r) => r.orderId === orderId)?.settlements[0];
  return settlement ? vnDay(settlement.settledAt) : null;
}

/** BE `AccountingEvidenceQuery.debtEvents`; `customerId` vắng = mọi khách. */
export function debtEvents(customerId?: string): DebtEvent[] {
  const own = mockInstallments().filter((i) => !customerId || i.customerId === customerId);
  const events: DebtEvent[] = [];
  for (const i of own) {
    const base = {
      installmentId: i.installmentId,
      currency: i.currency,
      contractNumber: i.contractNumber,
      orderNumber: i.orderNumber,
      seq: i.seq,
      name: i.name,
      affectsOwed: i.milestone !== "BEFORE_DELIVERY",
    };
    if (i.reachedAt)
      events.push({
        ...base,
        date: vnDay(i.reachedAt),
        key: i.installmentId,
        kind: "CHARGE",
        reference: i.contractNumber,
        amount: i.amount,
      });
    for (const r of mockReceipts())
      for (const line of r.lines.filter((l) => l.installmentId === i.installmentId)) {
        const evidence = {
          ...base,
          key: `${r.receiptId}${i.installmentId}`,
          reference: r.reference,
        };
        events.push({ ...evidence, date: r.receivedOn, kind: "RECEIPT", amount: line.amount });
        if (r.status === "VOIDED" && r.voidedAt)
          events.push({
            ...evidence,
            date: vnDay(r.voidedAt),
            kind: "RECEIPT_VOIDED",
            amount: line.amount,
          });
      }
    if (i.reducedAmount > 0)
      events.push({
        ...base,
        date: settledOn(i.orderId),
        key: `RED-${i.installmentId}`,
        kind: "REDUCTION",
        reference: null,
        amount: i.reducedAmount,
      });
    if (i.cancelled)
      events.push({
        ...base,
        date: settledOn(i.orderId),
        key: i.installmentId,
        kind: "CANCELLED",
        reference: i.contractNumber,
        amount: i.amount,
      });
  }
  for (const order of mockOrderRefunds().filter((o) => !customerId || o.customerId === customerId))
    for (const s of order.settlements)
      events.push({
        date: vnDay(s.settledAt),
        key: s.settlementId,
        installmentId: null,
        currency: order.currency,
        kind: "SETTLEMENT",
        reference: s.kind,
        contractNumber: own.find((i) => i.orderId === order.orderId)?.contractNumber ?? null,
        orderNumber: order.orderNumber,
        seq: null,
        name: s.kind,
        amount: s.refundable,
        affectsOwed: false,
      });
  for (const r of mockRefundRecords().filter(
    (x) => x.status === "RECORDED" && (!customerId || x.customerId === customerId),
  ))
    events.push({
      date: r.refundedOn,
      key: r.refundRecordId,
      installmentId: null,
      currency: r.currency,
      kind: "REFUND",
      reference: r.reference,
      contractNumber: null,
      orderNumber: r.orderNumber,
      seq: null,
      name: r.reference,
      amount: r.amount,
      affectsOwed: false,
    });
  return events;
}

export interface LedgerRow {
  evidence: DebtEvent;
  debit: number;
  credit: number;
  runningBalance: number;
}
export interface LedgerBalance {
  currency: string;
  opening: number;
  debits: number;
  credits: number;
  closing: number;
}

/**
 * BE `AccountingLedger.project`: dư nợ của từng đợt (đến mốc − đã thu − giảm trừ, không âm; đợt huỷ = 0), dòng trong kỳ
 * mang phần nợ / có làm đổi dư nợ; chứng từ trước kỳ vào số đầu kỳ. Chứng từ không ngày liệt kê riêng.
 */
export function projectLedger(events: readonly DebtEvent[], from: string, to: string) {
  const items = new Map<
    string,
    { amount: number; paid: number; reduced: number; charged: boolean; cancelled: boolean }
  >();
  const owedOf = (item: {
    amount: number;
    paid: number;
    reduced: number;
    charged: boolean;
    cancelled: boolean;
  }) => (item.charged && !item.cancelled ? Math.max(0, item.amount - item.paid - item.reduced) : 0);
  const running = new Map<string, number>();
  const opening = new Map<string, number>();
  const debits = new Map<string, number>();
  const credits = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, value: number) =>
    map.set(key, (map.get(key) ?? 0) + value);
  const rows: LedgerRow[] = [];
  const dated = events
    .filter((e): e is DebtEvent & { date: string } => e.date !== null && e.date <= to)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        DEBT_KINDS.indexOf(a.kind) - DEBT_KINDS.indexOf(b.kind) ||
        a.key.localeCompare(b.key),
    );
  for (const event of dated) {
    let delta = 0;
    if (event.affectsOwed && event.installmentId) {
      const item = items.get(event.installmentId) ?? {
        amount: 0,
        paid: 0,
        reduced: 0,
        charged: false,
        cancelled: false,
      };
      const before = owedOf(item);
      if (event.kind === "CHARGE") Object.assign(item, { amount: event.amount, charged: true });
      else if (event.kind === "RECEIPT") item.paid += event.amount;
      else if (event.kind === "RECEIPT_VOIDED") item.paid -= event.amount;
      else if (event.kind === "REDUCTION") item.reduced += event.amount;
      else if (event.kind === "CANCELLED") item.cancelled = true;
      items.set(event.installmentId, item);
      delta = owedOf(item) - before;
    }
    add(running, event.currency, delta);
    if (event.date < from) add(opening, event.currency, delta);
    else {
      add(debits, event.currency, Math.max(0, delta));
      add(credits, event.currency, Math.max(0, -delta));
      rows.push({
        evidence: event,
        debit: Math.max(0, delta),
        credit: Math.max(0, -delta),
        runningBalance: running.get(event.currency) ?? 0,
      });
    }
  }
  const balances: LedgerBalance[] = [...running.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, closing]) => ({
      currency,
      opening: opening.get(currency) ?? 0,
      debits: debits.get(currency) ?? 0,
      credits: credits.get(currency) ?? 0,
      closing,
    }));
  return { rows, balances, undatedEvidence: events.filter((e) => e.date === null) };
}

/** BE `AccountingLedger.reached`: số đã đến mốc trong kỳ (đợt ký, sau giao, phí; không gồm trước giao). */
export function reachedIn(
  events: readonly DebtEvent[],
  currency: string,
  from: string,
  to: string,
) {
  return events
    .filter(
      (e) =>
        e.affectsOwed &&
        e.kind === "CHARGE" &&
        e.currency === currency &&
        e.date !== null &&
        e.date >= from &&
        e.date <= to,
    )
    .reduce((sum, e) => sum + e.amount, 0);
}

/** BE `AccountingEvidenceQuery.forecast`: sẽ thu 7 / 30 ngày, chờ trước giao, số đợt đến hạn / quá hạn. */
export function forecast(currency: string, today = mockToday()) {
  const open = mockInstallments().filter(
    (i) =>
      i.currency === currency &&
      !["PAID", "CANCELLED"].includes(statusOf(i)) &&
      outstandingOf(i) > 0,
  );
  const dueWithin = (days: number) =>
    open
      .filter(
        (i) =>
          i.reachedAt !== null &&
          i.dueDate !== null &&
          i.dueDate >= today &&
          i.dueDate <= plusDays(today, days),
      )
      .reduce((sum, i) => sum + outstandingOf(i), 0);
  return {
    next7Days: dueWithin(6),
    next30Days: dueWithin(29),
    beforeDeliveryWaiting: open
      .filter((i) => i.milestone === "BEFORE_DELIVERY" && i.dueDate === null)
      .reduce((sum, i) => sum + outstandingOf(i), 0),
    dueIncludingOverdue: open.filter(
      (i) => i.reachedAt !== null && i.dueDate !== null && i.dueDate <= today,
    ).length,
    overdue: open.filter((i) => i.reachedAt !== null && i.dueDate !== null && i.dueDate < today)
      .length,
  };
}
