import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { formatMoney } from "@/lib/format/money";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Số / mã: mono, tabular — cột số căn phải (data-table-mode-a). */
export const MONO =
  "font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums whitespace-nowrap";

/** Số tiền đầy đủ của bảng / danh sách: dấu chấm hàng nghìn + "₫", canh phải, tabular; 0 hiện mờ. */
export function FullMoney({ amount, className }: { amount: number; className?: string }) {
  const tone = amount === 0 ? "text-ink-tertiary" : "font-medium";
  return <span className={`${MONO} ${tone} ${className ?? ""}`}>{formatMoney(amount, "VND")}</span>;
}

const I = FINANCE_REPORT_LABELS.installments;
const C = FINANCE_REPORT_LABELS.contracts;
const V = FINANCE_REPORT_LABELS.vehicleCosts;

export const INSTALLMENT_DRILL_COPY: LoadErrorCopy = {
  pageTitle: I.pageTitle,
  notFoundTitle: I.notFoundTitle,
  notFoundDescription: I.notFoundDescription,
  forbiddenDescription: I.forbiddenDescription,
  noReadDescription: I.noReadDescription,
};

export const VEHICLE_COST_COPY: LoadErrorCopy = {
  pageTitle: V.pageTitle,
  notFoundTitle: V.notFoundTitle,
  notFoundDescription: V.notFoundDescription,
  forbiddenDescription: I.forbiddenDescription,
  noReadDescription: I.noReadDescription,
};

export const CONTRACT_PAYMENTS_COPY: LoadErrorCopy = {
  pageTitle: C.pageTitle,
  notFoundTitle: C.notFoundTitle,
  notFoundDescription: C.notFoundDescription,
  forbiddenDescription: C.forbiddenDescription,
  noReadDescription: C.noReadDescription,
};
