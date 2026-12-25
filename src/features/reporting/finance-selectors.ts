/**
 * Màn tài chính — hàm thuần: địa chỉ drill-down của từng con số, mô hình các khối, số kiểm tra hạn mức. Mọi con số / cột /
 * dòng bấm được sang danh sách các dòng tạo nên nó (duyệt 05/12): danh sách nằm ở route riêng, tập và kỳ nằm trên URL nên link
 * gửi được và nút Quay lại đúng. Danh sách có sẵn (phiếu thu, giao dịch ngân hàng, hoá đơn) nhận bộ lọc qua đúng tham số URL
 * của trang đó.
 */

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { EINVOICE_LATE_WARNING, EINVOICE_ROUTES } from "@/constants/einvoice";
import {
  FINANCE_AGING_BUCKETS,
  FINANCE_PERIOD_URL_KEYS,
  FINANCE_SECTIONS,
} from "@/constants/finance-report";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { ADMIN_ROUTES } from "@/constants/routes";

import type { FinanceAgingKey, FinanceInstallmentSet } from "@/constants/finance-report";
import type { FinanceOverview } from "./types";
import type { DateRange } from "@/lib/date-range";
import type { FinancePeriod } from "@/lib/finance-period";

/** `path?key=value&…` bỏ khoá trống. */
export function withQuery(path: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/** "Doanh số" of Tổng quan tài chính for the same period: revenue by day, by SKU, and the orders by status. */
export function salesReportHref({
  preset,
  range,
}: Pick<FinancePeriod, "preset" | "range">): string {
  const custom = preset === "custom";
  const page = withQuery(ADMIN_ROUTES.reports.finance, {
    [FINANCE_PERIOD_URL_KEYS.period]: preset === "month" ? undefined : preset,
    [FINANCE_PERIOD_URL_KEYS.from]: custom ? range.from : undefined,
    [FINANCE_PERIOD_URL_KEYS.to]: custom ? range.to : undefined,
  });
  return `${page}#${FINANCE_SECTIONS.sales}`;
}

/** Danh sách đợt đứng sau một con số (`?set=`, và `customerId` / `contractId` khi chỉ một khách / hợp đồng). */
export function installmentsHref(
  set: FinanceInstallmentSet,
  filter: { customerId?: string | null | undefined; contractId?: string | null | undefined } = {},
): string {
  return withQuery(ADMIN_ROUTES.reports.financeInstallments, {
    set,
    customerId: filter.customerId ?? undefined,
    contractId: filter.contractId ?? undefined,
  });
}

/**
 * The same rows in "Đợt thanh toán", where they can be searched and a receipt recorded. Only the overdue set has an equal
 * filter there (both servers' reads use `payment.installment_is_overdue`); that list knows no contract filter.
 */
export function installmentListHref(filter: {
  set: FinanceInstallmentSet;
  customerId?: string;
  contractId?: string;
}): string | null {
  if (filter.set !== "OVERDUE" || filter.contractId) return null;
  return withQuery(PAYMENT_ROUTES.installments.list, {
    owing: "true",
    overdue: "true",
    customerId: filter.customerId,
  });
}

/** Phiếu thu còn hiệu lực có ngày nhận trong `range` — danh sách phiếu thu có sẵn (`status`, `receivedFrom`, `receivedTo`). */
export function receiptsHref(range: DateRange): string {
  return withQuery(PAYMENT_ROUTES.receipts.list, {
    status: "RECORDED",
    receivedFrom: range.from,
    receivedTo: range.to,
  });
}

/** Phiếu thu của một ngày (cột của biểu đồ "Đã thu theo ngày"). */
export function receiptsOfDayHref(day: string): string {
  return receiptsHref({ from: day, to: day });
}

/** Tiền về chưa khớp đợt: giao dịch ngân hàng RECEIVED + NEEDS_REVIEW (danh sách có sẵn, `status` nhiều giá trị). */
export function unmatchedBankHref(): string {
  return withQuery(BANK_TRANSACTION_ROUTES.list, { status: "RECEIVED,NEEDS_REVIEW" });
}

/** Chuyến thuê xe đã bàn giao trong kỳ. */
export function vehicleCostsHref(range: DateRange): string {
  return withQuery(ADMIN_ROUTES.reports.financeVehicleCosts, { from: range.from, to: range.to });
}

/** Hoá đơn đã phát hành có ngày lập trong kỳ (doanh thu theo HĐ điện tử, "Đã phát hành"). */
export function issuedInvoicesHref(range: DateRange): string {
  return withQuery(EINVOICE_ROUTES.list, {
    status: "ISSUED",
    issuedFrom: range.from,
    issuedTo: range.to,
  });
}

/** Hoá đơn đang gửi quá 30 phút: `submittedBefore` = mốc `stuckSince` BE trả. */
export function stuckInvoicesHref(stuckSince: string | null | undefined): string {
  return withQuery(EINVOICE_ROUTES.list, {
    status: "SUBMITTING",
    submittedBefore: stuckSince ?? undefined,
  });
}

export const rejectedInvoicesHref = (): string =>
  withQuery(EINVOICE_ROUTES.list, { status: "REJECTED" });
/** Phát hành trễ = hoá đơn lập trong kỳ mang cảnh báo `ISSUED_LATE` (WF-05 Q-10, BE `issuedLate`). */
export function lateInvoicesHref(range: DateRange): string {
  return withQuery(EINVOICE_ROUTES.list, {
    warning: EINVOICE_LATE_WARNING,
    issuedFrom: range.from,
    issuedTo: range.to,
  });
}
export const signatureInvoicesHref = (): string =>
  withQuery(EINVOICE_ROUTES.list, { warning: "SIGNATURE_INVALID" });

/** Hợp đồng ký trong kỳ → các đợt còn nợ của hợp đồng đó. */
export function contractInstallmentsHref(contractId: string): string {
  return installmentsHref("OPEN", { contractId });
}

/**
 * What stands behind one age group of a customer's debt. The five groups are lists of the finance report, which Sales may
 * not open; the overdue signing installments are not a group of the report, but the installment list, open to both, holds
 * exactly those.
 */
export function customerAgingHref(
  row: Pick<AgingRow, "key" | "set">,
  customerId: string,
  may: { openReport: boolean; openInstallments: boolean },
): string | null {
  if (row.key === "signingOverdue")
    return may.openInstallments ? PAYMENT_ROUTES.installments.signingOverdueOf(customerId) : null;
  return may.openReport ? installmentsHref(row.set, { customerId }) : null;
}

/** Trang công nợ của MỘT khách. */
export function customerDebtHref(customerId: string): string {
  return PAYMENT_ROUTES.receivablesOf(customerId);
}

/** Các khoá kỳ (`period`, `from`, `to`) cần mang theo khi chuyển giữa các trang có cùng bộ lọc kỳ. */
export const PERIOD_KEYS = Object.values(FINANCE_PERIOD_URL_KEYS);

export interface AgingRow {
  /** `signingOverdue`: đợt trả khi ký đã quá hạn, đứng ngoài năm nhóm tuổi nợ của BE. */
  readonly key: FinanceAgingKey | "signingOverdue";
  readonly set: FinanceInstallmentSet;
  readonly amount: number;
  /** Bề rộng thanh so với nhóm lớn nhất (0–100). */
  readonly percent: number;
}

/**
 * Năm nhóm tuổi nợ theo thứ tự trong màn; thanh dài theo nhóm lớn nhất. `signingOverdue` (đợt trả khi ký đã quá hạn) thành
 * một dòng cuối khi có, để tổng "Quá hạn" của khách khớp với tuổi nợ.
 */
export function agingRows(aging: FinanceOverview["aging"], signingOverdue = 0): AgingRow[] {
  const rows: Omit<AgingRow, "percent">[] = FINANCE_AGING_BUCKETS.map(({ key, set }) => ({
    key,
    set,
    amount: aging[key],
  }));
  if (signingOverdue > 0)
    rows.push({ key: "signingOverdue", set: "OVERDUE", amount: signingOverdue });
  const max = Math.max(0, ...rows.map((row) => row.amount));
  return rows.map((row) => ({
    ...row,
    percent: max > 0 ? Math.round((row.amount / max) * 100) : 0,
  }));
}

/**
 * % hạn mức = dư nợ tính hạn mức (`exposure`) / hạn mức, làm tròn; để trống (null) khi khách chưa có hạn mức (null hoặc 0)
 * hoặc BE không gửi `exposure`. Vượt 100% vẫn hiện số thật.
 */
export function limitPercent(
  exposure: number | null | undefined,
  creditLimit: number | null | undefined,
): number | null {
  if (exposure == null || creditLimit == null || creditLimit <= 0) return null;
  return Math.round((exposure / creditLimit) * 100);
}

/** MST khi `customerCode` của báo cáo là MST (10, 10-3, 12 chữ số); mã khách khác thì không phải MST. */
export function taxCodeOf(customerCode: string | null | undefined, pattern: RegExp): string | null {
  return customerCode && pattern.test(customerCode) ? customerCode : null;
}

/**
 * How much of "Quá hạn" is due on signing. The overview counts those installments, the receivables report does not (15
 * §4.3), which is why the two screens show two figures; `null` when both agree. Nothing else sets them apart: an
 * installment due before delivery has no due day, so it is never overdue (BE `Installment`).
 */
export function overdueOnSigning(
  overview: Pick<FinanceOverview, "overdue" | "overdueReceivable">,
): number | null {
  const amount = overview.overdue.amount - overview.overdueReceivable.amount;
  return amount > 0 ? amount : null;
}

export interface DebtSegment {
  readonly key: "overdue" | "dueSoon";
  readonly amount: number;
  /** Phần trăm bề rộng thanh trên tổng dư nợ mở (0–100). */
  readonly percent: number;
}

/**
 * Thanh cơ cấu dư nợ của một khách: quá hạn và đến hạn 7 ngày tới trên tổng đợt còn nợ (`set=OPEN`). Hai tập có thể chồng
 * nhau (đợt trước giao đã tới mốc vừa đến hạn vừa chặn bàn giao) nên thanh bị chặn ở 100% chứ không vượt.
 */
export function debtSegments(open: number, overdue: number, dueSoon: number): DebtSegment[] {
  const share = (amount: number) => (open > 0 ? Math.min(100, (amount / open) * 100) : 0);
  const overduePercent = share(overdue);
  const dueSoonPercent = Math.min(share(dueSoon), 100 - overduePercent);
  return [
    { key: "overdue", amount: overdue, percent: overduePercent },
    { key: "dueSoon", amount: dueSoon, percent: dueSoonPercent },
  ];
}

export interface ContractBarSegment {
  readonly key: "paid" | "overdue" | "notYetDue" | "reduced";
  readonly amount: number;
  readonly percent: number;
}

/** Thanh xếp chồng trên giá trị hợp đồng: đã thanh toán · quá hạn · chưa đến hạn · đã giảm trừ (đủ 100%). */
export function contractBarSegments(totals: {
  value: number;
  paid: number;
  overdue: number;
  notYetDue: number;
  reduced: number;
}): ContractBarSegment[] {
  const share = (amount: number) => (totals.value > 0 ? (amount / totals.value) * 100 : 0);
  return (["paid", "overdue", "notYetDue", "reduced"] as const).map((key) => ({
    key,
    amount: totals[key],
    percent: share(totals[key]),
  }));
}

/** % đã thanh toán của một hợp đồng (0–100, làm tròn). */
export function paidPercent(paid: number, value: number): number {
  if (value <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((paid / value) * 100)));
}
