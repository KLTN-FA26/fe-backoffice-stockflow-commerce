import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { rejectionLabel } from "@/constants/labels-einvoice";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { ADMIN_ROUTES } from "@/constants/routes";

import { afterDeliveryTerms, afterDeliveryText } from "@/lib/domain/payment-schedule";
import { formatDate, formatDateTime, formatDuration } from "@/lib/format/date";
import { shortInstallmentName } from "@/lib/format/installment-name";
import { formatMoney } from "@/lib/format/money";

import type {
  FinanceInstallmentRow,
  UrgentBankTransaction,
  UrgentCreditRequest,
  UrgentEInvoice,
  UrgentSchedule,
} from "./types";

const L = FINANCE_REPORT_LABELS.urgent;
const MINUTE_MS = 60_000;

export type UrgentKind = keyof typeof L.kinds;

/** One thing to do today, in the columns of the table; opening it leads to the page where it is done. */
export interface UrgentRow {
  readonly key: string;
  readonly kind: UrgentKind;
  readonly href: string;
  readonly customerId: string | null | undefined;
  readonly customerName: string | null | undefined;
  readonly detail: string;
  readonly amount: string | null;
  readonly time: { readonly text: string; readonly late?: boolean } | null;
}

const joined = (parts: readonly (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** How long something has waited at `now`, for a row that has no deadline of its own. */
function waitSince(since: string, now: number): UrgentRow["time"] {
  const ms = now - Date.parse(since);
  return { text: ms < MINUTE_MS ? L.justSent : L.waiting(formatDuration(ms)) };
}

export function bankRow(item: UrgentBankTransaction): UrgentRow {
  return {
    key: `bank-${item.id}`,
    kind: "bank",
    href: BANK_TRANSACTION_ROUTES.detail(item.id),
    customerId: item.customerId,
    customerName: item.customerName,
    detail: joined([item.content && `“${item.content}”`, item.gateway]),
    amount: formatMoney(item.amount, item.currency),
    time: { text: L.receivedAt(formatDateTime(item.transactionAt ?? item.receivedAt)) },
  };
}

export function installmentRow(item: FinanceInstallmentRow): UrgentRow {
  return {
    key: `installment-${item.id}`,
    kind: "installment",
    href: PAYMENT_ROUTES.installments.detail(item.id),
    customerId: item.customerId,
    customerName: item.customerName,
    detail: joined([item.orderNumber ?? item.contractNumber, shortInstallmentName(item.name)]),
    amount: formatMoney(item.outstanding, "VND"),
    time: item.daysOverdue ? { text: L.late(item.daysOverdue), late: true } : null,
  };
}

/** An invoice has a day the law wants it issued by; one refused close to that day comes before an older one. */
function issueDeadline(item: UrgentEInvoice): UrgentRow["time"] {
  if (item.overdue) return { text: L.issueLate, late: true };
  return item.issueDueAt ? { text: L.issueBy(formatDate(item.issueDueAt)) } : null;
}

export function invoiceRow(item: UrgentEInvoice): UrgentRow {
  const number = item.invoiceNumber ? String(item.invoiceNumber) : item.code;
  return {
    key: `invoice-${item.id}`,
    kind: "invoice",
    href: EINVOICE_ROUTES.detail(item.id),
    customerId: item.customerId,
    customerName: item.buyerName,
    detail: joined([L.invoiceNo(number), rejectionLabel(item.rejectionCode)]),
    amount: formatMoney(item.grandTotal, "VND"),
    time: issueDeadline(item),
  };
}

export function scheduleRow(item: UrgentSchedule, now: number): UrgentRow {
  const terms = afterDeliveryTerms(item.schedule.installments);
  return {
    key: `schedule-${item.customerId}`,
    kind: "schedule",
    href: ADMIN_ROUTES.customers.paymentSchedule(item.customerId),
    customerId: item.customerId,
    customerName: item.customerName,
    detail: terms ? afterDeliveryText(terms) : "",
    amount: null,
    time: item.schedule.setAt ? waitSince(item.schedule.setAt, now) : null,
  };
}

/** A request reaches accounting once Sales have given their opinion, so its wait is counted from there. */
export const requestedAt = (item: UrgentCreditRequest) => item.recommendedAt ?? item.submittedAt;

export function creditRequestRow(item: UrgentCreditRequest, now: number): UrgentRow {
  return {
    key: `credit-${item.id}`,
    kind: "creditRequest",
    href: CREDIT_REQUEST_ROUTES.detail(item.id),
    customerId: item.customerId,
    customerName: item.customerName,
    detail: L.creditTerm(item.requestedTermDays),
    amount: formatMoney(item.requestedLimit, item.currency),
    time: waitSince(requestedAt(item), now),
  };
}

/**
 * The `count` items that have waited longest. The BE gives a request no deadline (BE `CreditRequest`, `PaymentSchedule`)
 * and lists the one changed last first, so the wait is what says which to take first.
 */
export function longestWaits<T>(
  items: readonly T[],
  since: (item: T) => string | null | undefined,
  count: number,
): T[] {
  const time = (item: T) => Date.parse(since(item) ?? "") || Number.POSITIVE_INFINITY;
  return [...items].sort((a, b) => time(a) - time(b)).slice(0, count);
}
